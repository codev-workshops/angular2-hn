import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';
import unfetch from 'unfetch';

import { environment } from '../../../environments/environment';
import { StarRating, StarRatingMap, StarRatingsResponse } from '../models/star-rating';

const STORAGE_KEY = 'hn_star_ratings';
const MIN_RATING = 1;
const MAX_RATING = 5;

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export type FetchLike = (url: string, options?: RequestInit) => Promise<FetchResponseLike>;

@Injectable()
export class StarRatingService {
  static readonly MIN_RATING = MIN_RATING;
  static readonly MAX_RATING = MAX_RATING;

  apiBaseUrl: string;
  fetchFn: FetchLike;
  private ratingsSubject: BehaviorSubject<StarRatingMap>;

  constructor() {
    this.apiBaseUrl = environment.ratingsApiUrl;
    this.fetchFn = (url: string, options?: RequestInit) => unfetch(url, options);
    this.ratingsSubject = new BehaviorSubject<StarRatingMap>(this.readFromStorage());
  }

  get ratings$(): Observable<StarRatingMap> {
    return this.ratingsSubject.asObservable();
  }

  getRating(itemId: number): number {
    const record = this.ratingsSubject.getValue()[String(itemId)];
    return record ? record.rating : 0;
  }

  getRating$(itemId: number): Observable<number> {
    return this.ratingsSubject.asObservable().pipe(
      map(ratings => {
        const record = ratings[String(itemId)];
        return record ? record.rating : 0;
      }),
      distinctUntilChanged()
    );
  }

  loadRatingsForItems(itemIds: number[]): Observable<StarRatingMap> {
    const uniqueIds = Array.from(
      new Set(itemIds.filter(id => Number.isInteger(id) && id > 0))
    );
    if (uniqueIds.length === 0) {
      return of(this.ratingsSubject.getValue());
    }

    const url = `${this.apiBaseUrl}/ratings?ids=${uniqueIds.join(',')}`;
    return new Observable<StarRatingMap>(observer => {
      let cancelled = false;
      this.fetchFn(url)
        .then(res => {
          if (!res.ok) {
            throw new Error(`Ratings API error: ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (cancelled) {
            return;
          }
          const payload = data as StarRatingsResponse;
          const serverRatings = payload && payload.ratings ? payload.ratings : {};
          const merged = this.mergeRatings(serverRatings);
          observer.next(merged);
          observer.complete();
        })
        .catch(() => {
          if (!cancelled) {
            observer.next(this.ratingsSubject.getValue());
            observer.complete();
          }
        });

      return () => {
        cancelled = true;
      };
    });
  }

  loadRating(itemId: number): Observable<StarRating | null> {
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return of(null);
    }

    const url = `${this.apiBaseUrl}/ratings/${itemId}`;
    return new Observable<StarRating | null>(observer => {
      let cancelled = false;
      this.fetchFn(url)
        .then(res => {
          if (res.status === 404) {
            return null;
          }
          if (!res.ok) {
            throw new Error(`Ratings API error: ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (cancelled) {
            return;
          }
          if (data) {
            const record = data as StarRating;
            this.upsertLocal(record);
            observer.next(record);
          } else {
            observer.next(this.ratingsSubject.getValue()[String(itemId)] || null);
          }
          observer.complete();
        })
        .catch(() => {
          if (!cancelled) {
            observer.next(this.ratingsSubject.getValue()[String(itemId)] || null);
            observer.complete();
          }
        });

      return () => {
        cancelled = true;
      };
    });
  }

  setRating(itemId: number, rating: number): Observable<StarRating> {
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return throwError(new Error('itemId must be a positive integer'));
    }
    if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
      return throwError(new Error(`rating must be an integer between ${MIN_RATING} and ${MAX_RATING}`));
    }

    const optimisticRecord: StarRating = {
      itemId,
      rating,
      updatedAt: new Date().toISOString()
    };
    this.upsertLocal(optimisticRecord);

    const url = `${this.apiBaseUrl}/ratings/${itemId}`;
    return new Observable<StarRating>(observer => {
      let cancelled = false;
      this.fetchFn(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating })
      })
        .then(res => {
          if (!res.ok) {
            throw new Error(`Ratings API error: ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (cancelled) {
            return;
          }
          const saved = data as StarRating;
          this.upsertLocal(saved);
          observer.next(saved);
          observer.complete();
        })
        .catch(() => {
          if (!cancelled) {
            observer.next(optimisticRecord);
            observer.complete();
          }
        });

      return () => {
        cancelled = true;
      };
    });
  }

  clearRating(itemId: number): Observable<void> {
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return of(undefined);
    }

    const current = Object.assign({}, this.ratingsSubject.getValue());
    delete current[String(itemId)];
    this.updateState(current);

    const url = `${this.apiBaseUrl}/ratings/${itemId}`;
    return new Observable<void>(observer => {
      let cancelled = false;
      this.fetchFn(url, { method: 'DELETE' })
        .then(() => {
          if (!cancelled) {
            observer.next(undefined);
            observer.complete();
          }
        })
        .catch(() => {
          if (!cancelled) {
            observer.next(undefined);
            observer.complete();
          }
        });

      return () => {
        cancelled = true;
      };
    });
  }

  private mergeRatings(serverRatings: StarRatingMap): StarRatingMap {
    const merged = Object.assign({}, this.ratingsSubject.getValue());
    Object.keys(serverRatings).forEach(key => {
      const record = serverRatings[key];
      if (record && Number.isInteger(record.rating) && record.rating >= MIN_RATING && record.rating <= MAX_RATING) {
        merged[key] = record;
      }
    });
    this.updateState(merged);
    return merged;
  }

  private upsertLocal(record: StarRating): void {
    const next = Object.assign({}, this.ratingsSubject.getValue());
    next[String(record.itemId)] = record;
    this.updateState(next);
  }

  private updateState(next: StarRatingMap): void {
    this.ratingsSubject.next(next);
    this.writeToStorage(next);
  }

  private readFromStorage(): StarRatingMap {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  private writeToStorage(ratings: StarRatingMap): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
    } catch (err) {
      // Ignore storage quota / private mode errors
    }
  }
}
