import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

import { HackerNewsAPIService } from './hackernews-api.service';
import { StoryRating } from '../models/story-rating';

const STORAGE_KEY = 'hn_story_ratings';

@Injectable()
export class RatingsService {
  private ratingsSubject = new BehaviorSubject<{ [storyId: number]: number }>(this.readFromStorage());
  ratings$: Observable<{ [storyId: number]: number }> = this.ratingsSubject.asObservable();

  constructor(private hackerNewsAPIService: HackerNewsAPIService) {}

  getRating(storyId: number): number {
    return this.ratingsSubject.value[storyId] || 0;
  }

  loadRatingsForStories(storyIds: number[]): void {
    if (!storyIds || storyIds.length === 0) {
      return;
    }
    this.hackerNewsAPIService.fetchRatings(storyIds).subscribe(
      response => {
        if (!response || !response.ratings) {
          return;
        }
        const merged = { ...this.ratingsSubject.value };
        Object.keys(response.ratings).forEach(key => {
          const entry = response.ratings[Number(key)];
          if (entry && entry.rating >= 1 && entry.rating <= 5) {
            merged[entry.storyId] = entry.rating;
          }
        });
        this.updateState(merged);
      },
      () => {
        // Keep localStorage cache when ratings API is unavailable
      }
    );
  }

  loadRating(storyId: number): void {
    if (!storyId) {
      return;
    }
    this.hackerNewsAPIService.fetchItemRating(storyId).subscribe(
      entry => {
        if (entry && entry.rating >= 1 && entry.rating <= 5) {
          const updated = { ...this.ratingsSubject.value, [storyId]: entry.rating };
          this.updateState(updated);
        }
      },
      () => {
        // Keep localStorage cache when ratings API is unavailable
      }
    );
  }

  setRating(storyId: number, rating: number): Observable<StoryRating> {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return of({ storyId, rating: this.getRating(storyId), updatedAt: null });
    }
    const updated = { ...this.ratingsSubject.value, [storyId]: rating };
    this.updateState(updated);

    return this.hackerNewsAPIService.saveItemRating(storyId, rating).pipe(
      tap(saved => {
        if (saved && saved.rating >= 1 && saved.rating <= 5) {
          const confirmed = { ...this.ratingsSubject.value, [storyId]: saved.rating };
          this.updateState(confirmed);
        }
      }),
      catchError(() => of({ storyId, rating, updatedAt: new Date().toISOString() }))
    );
  }

  clearRating(storyId: number): Observable<StoryRating> {
    const updated = { ...this.ratingsSubject.value };
    delete updated[storyId];
    this.updateState(updated);

    return this.hackerNewsAPIService.deleteItemRating(storyId).pipe(
      catchError(() => of({ storyId, rating: 0, updatedAt: null }))
    );
  }

  private updateState(ratings: { [storyId: number]: number }): void {
    this.ratingsSubject.next(ratings);
    this.writeToStorage(ratings);
  }

  private readFromStorage(): { [storyId: number]: number } {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {};
      }
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  private writeToStorage(ratings: { [storyId: number]: number }): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
    } catch (err) {
      // Ignore storage quota / privacy mode errors
    }
  }
}
