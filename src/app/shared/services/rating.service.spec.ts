import { of } from 'rxjs';

import { RatingService } from './rating.service';

describe('RatingService', () => {
  beforeEach(() => localStorage.removeItem(RatingService.clientIdStorageKey));
  afterEach(() => localStorage.removeItem(RatingService.clientIdStorageKey));

  it('generates and persists an anonymous client id', () => {
    const service = new RatingService();
    expect(service.clientId).toMatch(/^[0-9a-f]{32}$/);
    expect(localStorage.getItem(RatingService.clientIdStorageKey)).toBe(service.clientId);
    expect(new RatingService().clientId).toBe(service.clientId);
  });

  it('reuses an existing client id', () => {
    localStorage.setItem(RatingService.clientIdStorageKey, 'existing-client-id');
    expect(new RatingService().clientId).toBe('existing-client-id');
  });

  it('fetches ratings for several items in one request', done => {
    const service = new RatingService();
    const summary = { itemId: 1, average: 4, count: 2, userRating: null };
    const request = spyOn<any>(service, 'request').and.returnValue(of({ ratings: { 1: summary } }));

    service.fetchRatings([1, 2]).subscribe(ratings => {
      expect(request).toHaveBeenCalledWith('/api/ratings?ids=1,2');
      expect(ratings).toEqual({ 1: summary });
      done();
    });
  });

  it('does not call the API when there are no items', done => {
    const service = new RatingService();
    const request = spyOn<any>(service, 'request');

    service.fetchRatings([]).subscribe(ratings => {
      expect(request).not.toHaveBeenCalled();
      expect(ratings).toEqual({});
      done();
    });
  });

  it('fetches a single item rating', () => {
    const service = new RatingService();
    const request = spyOn<any>(service, 'request').and.returnValue(of({}));

    service.fetchRating(42).subscribe();
    expect(request).toHaveBeenCalledWith('/api/ratings/42');
  });

  it('sends a rating with PUT', () => {
    const service = new RatingService();
    const request = spyOn<any>(service, 'request').and.returnValue(of({}));

    service.rateItem(42, 5).subscribe();
    expect(request).toHaveBeenCalledWith('/api/ratings/42', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 5 }),
    });
  });
});
