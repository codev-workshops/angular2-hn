import { of, throwError } from 'rxjs';

import { RatingsService } from './ratings.service';
import { HackerNewsAPIService } from './hackernews-api.service';

describe('RatingsService', () => {
  let service: RatingsService;
  let apiSpy: jasmine.SpyObj<HackerNewsAPIService>;

  beforeEach(() => {
    localStorage.removeItem('hn_story_ratings');
    apiSpy = jasmine.createSpyObj('HackerNewsAPIService', [
      'fetchRatings',
      'fetchItemRating',
      'saveItemRating',
      'deleteItemRating'
    ]);
    service = new RatingsService(apiSpy);
  });

  afterEach(() => {
    localStorage.removeItem('hn_story_ratings');
  });

  it('should batch-load ratings from API and update state', () => {
    apiSpy.fetchRatings.and.returnValue(
      of({
        ratings: {
          101: { storyId: 101, rating: 5, updatedAt: '2026-12-09T00:00:00Z' },
          102: { storyId: 102, rating: 3, updatedAt: '2026-12-09T00:00:00Z' }
        }
      })
    );

    service.loadRatingsForStories([101, 102]);

    expect(apiSpy.fetchRatings).toHaveBeenCalledWith([101, 102]);
    expect(service.getRating(101)).toBe(5);
    expect(service.getRating(102)).toBe(3);
  });

  it('should persist valid rating via API and update state', done => {
    apiSpy.saveItemRating.and.returnValue(
      of({ storyId: 201, rating: 4, updatedAt: '2026-12-09T00:00:00Z' })
    );

    service.setRating(201, 4).subscribe(result => {
      expect(apiSpy.saveItemRating).toHaveBeenCalledWith(201, 4);
      expect(result.rating).toBe(4);
      expect(service.getRating(201)).toBe(4);
      done();
    });
  });

  it('should fall back to localStorage when API fails on save', done => {
    apiSpy.saveItemRating.and.returnValue(throwError(new Error('offline')));

    service.setRating(301, 5).subscribe(result => {
      expect(result.rating).toBe(5);
      expect(service.getRating(301)).toBe(5);
      const cached = JSON.parse(localStorage.getItem('hn_story_ratings'));
      expect(cached[301]).toBe(5);
      done();
    });
  });

  it('should reject out-of-range ratings without calling API', done => {
    service.setRating(401, 6).subscribe(() => {
      expect(apiSpy.saveItemRating).not.toHaveBeenCalled();
      expect(service.getRating(401)).toBe(0);
      done();
    });
  });
});
