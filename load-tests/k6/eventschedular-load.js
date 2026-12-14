/**
 * k6 Load Test Suite — Campus Event Calendar & Student Registration System
 *
 * SAFETY GUARD: Requires CONFIRM_STAGING_LOAD_TEST=true and staging credentials.
 * Never run against production with real student registrations.
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const STAGING_EVENT_ID = __ENV.STAGING_EVENT_ID || '';
const STAGING_EVENT_DATE = __ENV.STAGING_EVENT_DATE || '2026-12-20';
const CALENDAR_START = __ENV.CALENDAR_START || '2026-11-29';
const CALENDAR_END = __ENV.CALENDAR_END || '2027-01-02';
const HOST_BEARER_TOKEN = __ENV.HOST_BEARER_TOKEN || '';
const PROFILE = (__ENV.PROFILE || '100').toLowerCase();

if (__ENV.CONFIRM_STAGING_LOAD_TEST !== 'true') {
  throw new Error(
    'Refusing to execute load test without CONFIRM_STAGING_LOAD_TEST=true (staging safeguard).',
  );
}

const dbErrors = new Counter('db_errors');
const rateLimitedResponses = new Counter('rate_limited_responses');
const failedRegistrations = new Counter('failed_registrations');
const successfulRegistrations = new Counter('successful_registrations');
const registrationErrorRate = new Rate('registration_error_rate');
const calendarLatency = new Trend('calendar_api_latency', true);
const registrationLatency = new Trend('registration_submit_latency', true);

function buildStages() {
  switch (PROFILE) {
    case '100':
      return [
        { duration: '30s', target: 100 },
        { duration: '1m', target: 100 },
        { duration: '20s', target: 0 },
      ];
    case '250':
      return [
        { duration: '30s', target: 250 },
        { duration: '1m', target: 250 },
        { duration: '20s', target: 0 },
      ];
    case '500':
      return [
        { duration: '45s', target: 500 },
        { duration: '1m30s', target: 500 },
        { duration: '30s', target: 0 },
      ];
    case '1000':
      return [
        { duration: '1m', target: 1000 },
        { duration: '2m', target: 1000 },
        { duration: '30s', target: 0 },
      ];
    case 'ramp':
    default:
      return [
        { duration: '30s', target: 100 },
        { duration: '45s', target: 250 },
        { duration: '45s', target: 500 },
        { duration: '1m', target: 1000 },
        { duration: '1m', target: 1000 },
        { duration: '30s', target: 0 },
      ];
  }
}

export const options = {
  stages: buildStages(),
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    calendar_api_latency: ['p(95)<500', 'p(99)<1200'],
    registration_submit_latency: ['p(95)<1200', 'p(99)<2500'],
    registration_error_rate: ['rate<0.02'],
  },
};

function makeUuidLike(vu, iter) {
  const hexVu = vu.toString(16).padStart(8, '0').slice(-8);
  const hexIter = iter.toString(16).padStart(12, '0').slice(-12);
  return `${hexVu}-0000-4000-8000-${hexIter}`;
}

export default function () {
  const roll = Math.random();

  // 1. 55%: Public student calendar landing + monthly events API
  if (roll < 0.55) {
    group('calendar_load', () => {
      const pageRes = http.get(`${BASE_URL}/`);
      check(pageRes, { 'landing status 200': (r) => r.status === 200 });

      const eventsRes = http.get(
        `${BASE_URL}/api/events?startDate=${CALENDAR_START}&endDate=${CALENDAR_END}`,
      );
      calendarLatency.add(eventsRes.timings.duration);
      check(eventsRes, { 'events api status 200': (r) => r.status === 200 });
      if (eventsRes.status >= 500) dbErrors.add(1);
    });
  }
  // 2. 25%: Date click event fetch + event detail retrieval
  else if (roll < 0.8) {
    group('event_and_form_lookup', () => {
      const dateRes = http.get(`${BASE_URL}/api/events?date=${STAGING_EVENT_DATE}`);
      calendarLatency.add(dateRes.timings.duration);
      check(dateRes, { 'date events status 200': (r) => r.status === 200 });

      if (STAGING_EVENT_ID) {
        const detailRes = http.get(`${BASE_URL}/api/events/${STAGING_EVENT_ID}`);
        check(detailRes, { 'event detail status 200': (r) => r.status === 200 });
      }
    });
  }
  // 3. 15%: Synthetic student registration submission (with unique IP header if staging tests burst)
  else if (roll < 0.95 && STAGING_EVENT_ID) {
    group('registration_submit', () => {
      const idempotencyKey = makeUuidLike(__VU, __ITER);
      const syntheticIp = `198.51.${(__VU % 250) + 1}.${(__ITER % 250) + 1}`;
      const payload = JSON.stringify({
        event_id: STAGING_EVENT_ID,
        expected_event_date: STAGING_EVENT_DATE,
        student_name: `LoadTest Student ${__VU}-${__ITER}`,
        college_name: `Synthetic College ${(__VU % 15) + 1}`,
        academic_year: (__ITER % 4) + 1,
        member_1: `LoadTest Lead ${__VU}-${__ITER}`,
        member_2: __ITER % 2 === 0 ? `LoadTest Member ${__VU}-${__ITER}` : null,
        idempotency_key: idempotencyKey,
        website: '',
      });

      const res = http.post(`${BASE_URL}/api/registrations`, payload, {
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'X-Forwarded-For': syntheticIp,
        },
      });

      registrationLatency.add(res.timings.duration);

      if (res.status === 201) {
        successfulRegistrations.add(1);
        registrationErrorRate.add(false);
      } else if (res.status === 429) {
        rateLimitedResponses.add(1);
        registrationErrorRate.add(false);
      } else {
        failedRegistrations.add(1);
        registrationErrorRate.add(true);
        if (res.status >= 500) dbErrors.add(1);
      }

      check(res, {
        'registration accepted or cleanly rate-limited': (r) =>
          r.status === 201 || r.status === 429,
      });
    });
  }
  // 4. 5%: Host dashboard + paginated registrations read
  else if (HOST_BEARER_TOKEN) {
    group('host_data_retrieval', () => {
      const headers = { Authorization: `Bearer ${HOST_BEARER_TOKEN}` };
      const dashRes = http.get(
        `${BASE_URL}/api/host/dashboard?today=${STAGING_EVENT_DATE}`,
        { headers },
      );
      check(dashRes, { 'host dashboard 200': (r) => r.status === 200 });

      const regRes = http.get(`${BASE_URL}/api/host/registrations?page=1&pageSize=20`, {
        headers,
      });
      check(regRes, { 'host paginated registrations 200': (r) => r.status === 200 });
      if (dashRes.status >= 500 || regRes.status >= 500) dbErrors.add(1);
    });
  }

  sleep(0.5 + Math.random() * 1.0);
}
