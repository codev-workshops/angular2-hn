import { HackerNewsAPIService } from './hackernews-api.service';
import { RatingSummary } from '../models/rating';

interface RecordedRequest {
  method: string;
  url: string;
  headers: { [name: string]: string };
  body: string | null;
}

class FakeXMLHttpRequest {
  static nextResponse: { status: number; body: string };
  static requests: RecordedRequest[] = [];

  status = 0;
  statusText = '';
  responseURL = '';
  responseText = '';
  withCredentials = false;
  onload: () => void;
  onerror: () => void;
  private request: RecordedRequest;

  open(method: string, url: string) {
    this.request = { method, url, headers: {}, body: null };
  }

  setRequestHeader(name: string, value: string) {
    this.request.headers[name] = value;
  }

  getAllResponseHeaders() {
    return '';
  }

  send(body: string | null) {
    this.request.body = body;
    FakeXMLHttpRequest.requests.push(this.request);
    this.status = FakeXMLHttpRequest.nextResponse.status;
    this.responseText = FakeXMLHttpRequest.nextResponse.body;
    setTimeout(() => this.onload());
  }
}

describe('HackerNewsAPIService ratings', () => {
  const summary: RatingSummary = { itemId: 7, average: 4.5, count: 2, userRating: 5 };
  let service: HackerNewsAPIService;
  let originalXhr: typeof XMLHttpRequest;

  beforeEach(() => {
    originalXhr = (window as any).XMLHttpRequest;
    (window as any).XMLHttpRequest = FakeXMLHttpRequest;
    FakeXMLHttpRequest.requests = [];
    localStorage.removeItem('ratingVoterId');
    service = new HackerNewsAPIService();
    service.ratingsUrl = 'http://ratings.test/api';
  });

  afterEach(() => {
    (window as any).XMLHttpRequest = originalXhr;
    localStorage.removeItem('ratingVoterId');
  });

  it('creates a stable anonymous voter id', () => {
    const voterId = service.voterId;
    expect(voterId).toMatch(/^[0-9a-f]{32}$/);
    expect(service.voterId).toBe(voterId);
    expect(localStorage.getItem('ratingVoterId')).toBe(voterId);
  });

  it('fetches ratings for a batch of items in one request', done => {
    FakeXMLHttpRequest.nextResponse = { status: 200, body: JSON.stringify({ ratings: [summary] }) };
    service.fetchRatings([7, 8]).subscribe(ratings => {
      expect(ratings).toEqual([summary]);
      expect(FakeXMLHttpRequest.requests.length).toBe(1);
      const request = FakeXMLHttpRequest.requests[0];
      expect(request.method).toBe('get');
      expect(request.url).toBe('http://ratings.test/api/ratings?ids=7,8');
      expect(request.headers['X-Voter-Id']).toBe(service.voterId);
      done();
    });
  });

  it('fetches a single item rating', done => {
    FakeXMLHttpRequest.nextResponse = { status: 200, body: JSON.stringify(summary) };
    service.fetchRating(7).subscribe(rating => {
      expect(rating).toEqual(summary);
      expect(FakeXMLHttpRequest.requests[0].url).toBe('http://ratings.test/api/ratings/7');
      done();
    });
  });

  it('stores a rating with PUT', done => {
    FakeXMLHttpRequest.nextResponse = { status: 200, body: JSON.stringify(summary) };
    service.rateItem(7, 5).subscribe(rating => {
      const request = FakeXMLHttpRequest.requests[0];
      expect(rating).toEqual(summary);
      expect(request.method).toBe('PUT');
      expect(request.url).toBe('http://ratings.test/api/ratings/7');
      expect(request.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(request.body)).toEqual({ rating: 5 });
      done();
    });
  });

  it('errors when the API returns an error envelope', done => {
    FakeXMLHttpRequest.nextResponse = { status: 400, body: JSON.stringify({ error: { message: 'bad' } }) };
    service.rateItem(7, 9).subscribe(
      () => fail('expected an error'),
      error => {
        expect(error.message).toBe('Ratings API request failed');
        done();
      }
    );
  });

  it('errors when the API is unavailable and returns non-JSON', done => {
    FakeXMLHttpRequest.nextResponse = { status: 200, body: '<!doctype html>' };
    service.fetchRatings([7]).subscribe(
      () => fail('expected an error'),
      error => {
        expect(error).toEqual(jasmine.any(SyntaxError));
        done();
      }
    );
  });
});
