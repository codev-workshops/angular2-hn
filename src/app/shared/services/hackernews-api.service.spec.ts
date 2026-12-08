import { HackerNewsAPIService } from './hackernews-api.service';

interface RecordedRequest {
  method: string;
  url: string;
  headers: { [name: string]: string };
  body: string;
}

describe('HackerNewsAPIService ratings', () => {
  let service: HackerNewsAPIService;
  let requests: RecordedRequest[];
  let responseStatus: number;
  let responseBody: object;
  let originalXhr: typeof XMLHttpRequest;

  class FakeXhr {
    status = 0;
    statusText = '';
    responseText = '';
    responseURL = '';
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

    send(body: string) {
      this.request.body = body;
      requests.push(this.request);
      this.status = responseStatus;
      this.responseText = JSON.stringify(responseBody);
      setTimeout(() => this.onload());
    }
  }

  beforeEach(() => {
    localStorage.removeItem('ratingVoterId');
    requests = [];
    responseStatus = 200;
    originalXhr = (window as any).XMLHttpRequest;
    (window as any).XMLHttpRequest = FakeXhr;
    service = new HackerNewsAPIService();
  });

  afterEach(() => {
    (window as any).XMLHttpRequest = originalXhr;
    localStorage.removeItem('ratingVoterId');
  });

  it('fetches ratings for a batch of ids with a persistent voter id', done => {
    const ratings = { 1: { itemId: 1, average: 4, count: 2, userRating: null } };
    responseBody = { ratings };

    service.fetchRatings([1, 2]).subscribe(result => {
      expect(result).toEqual(ratings);
      expect(requests[0].method).toBe('get');
      expect(requests[0].url).toBe('/api/ratings?ids=1,2');
      const voterId = requests[0].headers['X-Voter-Id'];
      expect(voterId).toMatch(/^[0-9a-f]{32}$/);
      expect(localStorage.getItem('ratingVoterId')).toBe(voterId);
      done();
    });
  });

  it('fetches the rating of a single item', done => {
    responseBody = { itemId: 7, average: null, count: 0, userRating: null };

    service.fetchRating(7).subscribe(result => {
      expect(result).toEqual({ itemId: 7, average: null, count: 0, userRating: null });
      expect(requests[0].url).toBe('/api/ratings/7');
      done();
    });
  });

  it('stores a rating with PUT and reuses the voter id', done => {
    localStorage.setItem('ratingVoterId', 'abcdef0123456789abcdef0123456789');
    responseBody = { itemId: 7, average: 5, count: 1, userRating: 5 };

    service.rateItem(7, 5).subscribe(result => {
      expect(result.userRating).toBe(5);
      expect(requests[0].method).toBe('PUT');
      expect(requests[0].url).toBe('/api/ratings/7');
      expect(requests[0].headers['Content-Type']).toBe('application/json');
      expect(requests[0].headers['X-Voter-Id']).toBe('abcdef0123456789abcdef0123456789');
      expect(JSON.parse(requests[0].body)).toEqual({ rating: 5 });
      done();
    });
  });

  it('errors when the API responds with an error body', done => {
    responseStatus = 400;
    responseBody = { error: '"rating" must be an integer from 1 to 5' };

    service.rateItem(7, 9).subscribe(
      () => fail('expected an error'),
      (err: Error) => {
        expect(err.message).toBe('"rating" must be an integer from 1 to 5');
        done();
      }
    );
  });
});
