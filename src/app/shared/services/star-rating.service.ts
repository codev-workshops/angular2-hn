import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';

import { StarRatingSummary, StarRatingsMap } from '../models/star-rating';
import { HackerNewsAPIService } from './hackernews-api.service';

const CLIENT_ID_STORAGE_KEY = 'hn_star_rating_client_id';
const LOCAL_RATINGS_STORAGE_KEY = 'hn_star_ratings_cache';
const MIN_RATING = 1;
const MAX_RATING = 5;

@Injectable()
export class StarRatingService {
  private ratingsSubject: BehaviorSubject<StarRatingsMap>;
  private clientId: string;

  constructor(private hackerNewsAPIService: HackerNewsAPIService) {
    this.clientId = this.getOrCreateClientId();
    this.ratingsSubject = new BehaviorSubject<StarRatingsMap>(this.readLocalCache());
  }

  getRating$(itemId: number): Observable<StarRatingSummary> {
    return this.ratingsSubject.asObservable().pipe(
      map(ratings => ratings[String(itemId)] || this.emptySummary(itemId))
    );
  }

  loadRatingsForItems(itemIds: number[]): Observable<StarRatingsMap> {
    const validIds = itemIds.filter(id => Number.isInteger(id) && id > 0);
    if (validIds.length === 0) {
      return of(this.ratingsSubject.getValue());
    }

    return this.hackerNewsAPIService.fetchRatings(validIds, this.clientId).pipe(
      tap(fetched => this.mergeRatings(fetched)),
      catchError(() => of(this.ratingsSubject.getValue()))
    );
  }

  loadRatingForItem(itemId: number): Observable<StarRatingSummary> {
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return of(this.emptySummary(itemId));
    }

    return this.hackerNewsAPIService.fetchItemRating(itemId, this.clientId).pipe(
      tap(summary => this.mergeRatings({ [String(itemId)]: summary })),
      catchError(() => of(this.ratingsSubject.getValue()[String(itemId)] || this.emptySummary(itemId)))
    );
  }

  rateItem(itemId: number, rating: number): Observable<StarRatingSummary> {
    if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
      return throwError(new Error('Rating must be an integer between 1 and 5.'));
    }

    const current = this.ratingsSubject.getValue()[String(itemId)] || this.emptySummary(itemId);
    const optimistic = this.computeOptimisticSummary(current, rating);
    this.mergeRatings({ [String(itemId)]: optimistic });

    return this.hackerNewsAPIService.saveItemRating(itemId, rating, this.clientId).pipe(
      tap(summary => this.mergeRatings({ [String(itemId)]: summary })),
      catchError(() => of(optimistic))
    );
  }

  private emptySummary(itemId: number): StarRatingSummary {
    return {
      itemId,
      average: 0,
      count: 0,
      userRating: null
    };
  }

  private computeOptimisticSummary(current: StarRatingSummary, rating: number): StarRatingSummary {
    const hadRating = current.userRating !== null;
    const prevSum = current.average * current.count;
    const nextCount = hadRating ? current.count : current.count + 1;
    const nextSum = hadRating ? prevSum - current.userRating + rating : prevSum + rating;
    const nextAverage = nextCount > 0 ? Math.round((nextSum / nextCount) * 10) / 10 : rating;

    return {
      itemId: current.itemId,
      average: nextAverage,
      count: nextCount,
      userRating: rating
    };
  }

  private mergeRatings(incoming: StarRatingsMap): void {
    const merged: StarRatingsMap = {
      ...this.ratingsSubject.getValue(),
      ...incoming
    };
    this.ratingsSubject.next(merged);
    this.writeLocalCache(merged);
  }

  private getOrCreateClientId(): string {
    try {
      const existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
      if (existing) {
        return existing;
      }
      const generated = `hn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
      return generated;
    } catch {
      return `hn-mem-${Date.now().toString(36)}`;
    }
  }

  private readLocalCache(): StarRatingsMap {
    try {
      const raw = localStorage.getItem(LOCAL_RATINGS_STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeLocalCache(ratings: StarRatingsMap): void {
    try {
      localStorage.setItem(LOCAL_RATINGS_STORAGE_KEY, JSON.stringify(ratings));
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }
}
