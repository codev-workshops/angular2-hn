import { StarRatingService, FetchResponseLike } from './star-rating.service';

describe('StarRatingService', () => {
  let service: StarRatingService;

  beforeEach(() => {
    localStorage.clear();
    service = new StarRatingService();
  });

  afterEach(() => {
    localStorage.clear();
  });

  function mockResponse(status: number, body: unknown): Promise<FetchResponseLike> {
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body)
    });
  }

  it('returns 0 for unrated items', () => {
    expect(service.getRating(1001)).toBe(0);
  });

  it('rejects ratings outside the 1-5 integer range', done => {
    service.setRating(1001, 0).subscribe(
      () => fail('expected error for rating 0'),
      err => {
        expect(err.message).toContain('between 1 and 5');
        service.setRating(1001, 6).subscribe(
          () => fail('expected error for rating 6'),
          err2 => {
            expect(err2.message).toContain('between 1 and 5');
            service.setRating(1001, 3.5).subscribe(
              () => fail('expected error for fractional rating'),
              err3 => {
                expect(err3.message).toContain('between 1 and 5');
                done();
              }
            );
          }
        );
      }
    );
  });

  it('stores rating via PUT API, updates observable, and caches to localStorage', done => {
    const calls: { url: string; options?: RequestInit }[] = [];
    service.fetchFn = (url: string, options?: RequestInit) => {
      calls.push({ url, options });
      return mockResponse(200, { itemId: 42, rating: 5, updatedAt: '2026-01-01T00:00:00.000Z' });
    };

    const emitted: number[] = [];
    const sub = service.getRating$(42).subscribe(val => emitted.push(val));

    service.setRating(42, 5).subscribe(saved => {
      expect(saved.rating).toBe(5);
      expect(service.getRating(42)).toBe(5);
      expect(emitted).toEqual([0, 5]);
      expect(calls.length).toBe(1);
      expect(calls[0].url).toContain('/ratings/42');
      expect(calls[0].options && calls[0].options.method).toBe('PUT');
      const stored = JSON.parse(localStorage.getItem('hn_star_ratings') || '{}');
      expect(stored['42'].rating).toBe(5);
      sub.unsubscribe();
      done();
    });
  });

  it('keeps optimistic local rating when API is unreachable', done => {
    service.fetchFn = () => Promise.reject(new Error('network down'));

    service.setRating(77, 4).subscribe(saved => {
      expect(saved.itemId).toBe(77);
      expect(saved.rating).toBe(4);
      expect(service.getRating(77)).toBe(4);
      done();
    });
  });

  it('batch-loads ratings in a single GET request', done => {
    const urls: string[] = [];
    service.fetchFn = (url: string) => {
      urls.push(url);
      return mockResponse(200, {
        ratings: {
          10: { itemId: 10, rating: 2 },
          20: { itemId: 20, rating: 5 }
        }
      });
    };

    service.loadRatingsForItems([10, 20, 10]).subscribe(() => {
      expect(urls.length).toBe(1);
      expect(urls[0]).toContain('/ratings?ids=10,20');
      expect(service.getRating(10)).toBe(2);
      expect(service.getRating(20)).toBe(5);
      done();
    });
  });

  it('clears a stored rating locally and calls DELETE', done => {
    let deleteCalled = false;
    service.fetchFn = (url: string, options?: RequestInit) => {
      if (options && options.method === 'DELETE') {
        deleteCalled = true;
        return mockResponse(200, { deleted: true, itemId: 55 });
      }
      return mockResponse(200, { itemId: 55, rating: 3 });
    };

    service.setRating(55, 3).subscribe(() => {
      expect(service.getRating(55)).toBe(3);
      service.clearRating(55).subscribe(() => {
        expect(service.getRating(55)).toBe(0);
        expect(deleteCalled).toBe(true);
        done();
      });
    });
  });
});
