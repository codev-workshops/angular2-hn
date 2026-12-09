import { of, throwError } from 'rxjs';

import { StarRatingSummary, StarRatingsMap } from '../models/star-rating';
import { HackerNewsAPIService } from './hackernews-api.service';
import { StarRatingService } from './star-rating.service';

describe('StarRatingService', () => {
  let apiSpy: jasmine.SpyObj<HackerNewsAPIService>;
  let service: StarRatingService;

  beforeEach(() => {
    localStorage.removeItem('hn_star_ratings_cache');
    localStorage.removeItem('hn_star_rating_client_id');
    apiSpy = jasmine.createSpyObj('HackerNewsAPIService', [
      'fetchRatings',
      'fetchItemRating',
      'saveItemRating'
    ]);
    service = new StarRatingService(apiSpy);
  });

  afterEach(() => {
    localStorage.removeItem('hn_star_ratings_cache');
    localStorage.removeItem('hn_star_rating_client_id');
  });

  it('returns an empty summary for an unrated item', done => {
    service.getRating$(999).subscribe(summary => {
      expect(summary).toEqual({
        itemId: 999,
        average: 0,
        count: 0,
        userRating: null
      });
      done();
    });
  });

  it('batch loads ratings for feed items and updates subscribers', done => {
    const mockResponse: StarRatingsMap = {
      101: { itemId: 101, average: 4.5, count: 2, userRating: 5 },
      102: { itemId: 102, average: 3, count: 1, userRating: null }
    };
    apiSpy.fetchRatings.and.returnValue(of(mockResponse));

    service.loadRatingsForItems([101, 102]).subscribe(() => {
      expect(apiSpy.fetchRatings).toHaveBeenCalledWith([101, 102], jasmine.any(String));
      service.getRating$(101).subscribe(summary => {
        expect(summary).toEqual(mockResponse['101']);
        done();
      });
    });
  });

  it('loads a single item rating', done => {
    const mockSummary: StarRatingSummary = {
      itemId: 205,
      average: 4,
      count: 3,
      userRating: 4
    };
    apiSpy.fetchItemRating.and.returnValue(of(mockSummary));

    service.loadRatingForItem(205).subscribe(summary => {
      expect(apiSpy.fetchItemRating).toHaveBeenCalledWith(205, jasmine.any(String));
      expect(summary).toEqual(mockSummary);
      done();
    });
  });

  it('rejects out-of-range or non-integer ratings', () => {
    const invalidValues = [0, 6, -1, 3.5];
    invalidValues.forEach(value => {
      let caughtError: Error;
      service.rateItem(101, value).subscribe(
        () => fail(`Expected rating ${value} to fail`),
        err => caughtError = err
      );
      expect(caughtError).toBeTruthy();
    });
    expect(apiSpy.saveItemRating).not.toHaveBeenCalled();
  });

  it('saves a valid 1-5 rating via API and updates cached summary', done => {
    const serverResponse: StarRatingSummary = {
      itemId: 301,
      average: 4.5,
      count: 2,
      userRating: 5
    };
    apiSpy.saveItemRating.and.returnValue(of(serverResponse));

    service.rateItem(301, 5).subscribe(summary => {
      expect(apiSpy.saveItemRating).toHaveBeenCalledWith(301, 5, jasmine.any(String));
      expect(summary).toEqual(serverResponse);
      done();
    });
  });

  it('keeps optimistic local rating if API save fails offline', done => {
    apiSpy.saveItemRating.and.returnValue(throwError(new Error('Network offline')));

    service.rateItem(404, 4).subscribe(summary => {
      expect(summary).toEqual({
        itemId: 404,
        average: 4,
        count: 1,
        userRating: 4
      });
      done();
    });
  });
});
