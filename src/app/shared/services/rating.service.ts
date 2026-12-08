import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import fetch from 'unfetch';

import { environment } from '../../../environments/environment';
import { RatingSummary, RatingSummaryMap } from '../models/rating';

@Injectable({
  providedIn: 'root'
})
export class RatingService {
  static readonly clientIdStorageKey = 'ratingClientId';
  static readonly maxRating = 5;

  baseUrl: string = environment.ratingsApiUrl;
  readonly clientId: string;

  constructor() {
    this.clientId = this.loadClientId();
  }

  fetchRatings(itemIds: number[]): Observable<RatingSummaryMap> {
    if (itemIds.length === 0) {
      return of({});
    }
    return this.request<{ ratings: RatingSummaryMap }>(`${this.baseUrl}/ratings?ids=${itemIds.join(',')}`).pipe(
      map(response => response.ratings)
    );
  }

  fetchRating(itemId: number): Observable<RatingSummary> {
    return this.request<RatingSummary>(`${this.baseUrl}/ratings/${itemId}`);
  }

  rateItem(itemId: number, rating: number): Observable<RatingSummary> {
    return this.request<RatingSummary>(`${this.baseUrl}/ratings/${itemId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    });
  }

  private request<T>(url: string, options: { method?: string; headers?: { [name: string]: string }; body?: string } = {}) {
    const headers = { ...options.headers, 'X-Client-Id': this.clientId };
    return new Observable<T>(observer => {
      let cancelled = false;
      fetch(url, { ...options, headers })
        .then(res => {
          if (!res.ok) {
            throw new Error(`Ratings request failed with status ${res.status}`);
          }
          return res.json();
        })
        .then(data => {
          if (!cancelled) {
            observer.next(data);
            observer.complete();
          }
        })
        .catch(err => {
          if (!cancelled) {
            observer.error(err);
          }
        });
      return () => {
        cancelled = true;
      };
    });
  }

  private loadClientId(): string {
    let clientId = localStorage.getItem(RatingService.clientIdStorageKey);
    if (!clientId) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      clientId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(RatingService.clientIdStorageKey, clientId);
    }
    return clientId;
  }
}
