import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/Observable';
import fetch from 'unfetch';
import {map } from 'rxjs/operators';

import { Story } from '../models/story';
import { User } from '../models/user';
import { PollResult } from '../models/poll-result';
import { RatingSummary } from '../models/rating';
import { environment } from '../../../environments/environment';

const VOTER_ID_KEY = 'ratingVoterId';

// wrap fetch in observable so we can keep it chill
@Injectable()
export class HackerNewsAPIService {
  baseUrl: string;
  ratingsUrl: string;

  constructor() {
    this.baseUrl = 'https://node-hnapi.herokuapp.com';
    this.ratingsUrl = environment.ratingsApiUrl;
  }

  fetchFeed(feedType: string, page: number): Observable<Story[]> {
    return lazyFetch(`${this.baseUrl}/${feedType}?page=${page}`);
  }

  fetchItemContent(id: number): Observable<Story> {
    return lazyFetch(`${this.baseUrl}/item/${id}`).pipe(map((story: Story) => {
      if (story.type === 'poll') {
        let numberOfPollOptions = story.poll.length;
        story.poll_votes_count = 0;
        for (let i = 1; i <= numberOfPollOptions; i++) {
          this.fetchPollContent(story.id + i).subscribe(pollResults => {
            story.poll[i - 1] = pollResults;
            story.poll_votes_count += pollResults.points;
          });
        }
      }
      return story;
    }));
  }

  fetchPollContent(id: number): Observable<PollResult> {
    return lazyFetch(`${this.baseUrl}/item/${id}`);
  }

  fetchUser(id: string): Observable<User> {
    return lazyFetch(`${this.baseUrl}/user/${id}`);
  }

  fetchRatings(itemIds: number[]): Observable<RatingSummary[]> {
    return lazyFetch<{ ratings: RatingSummary[] }>(
      `${this.ratingsUrl}/ratings?ids=${itemIds.join(',')}`,
      { headers: this.ratingHeaders() }
    ).pipe(map(response => assertRatingResponse(response).ratings));
  }

  fetchRating(itemId: number): Observable<RatingSummary> {
    return lazyFetch<RatingSummary>(`${this.ratingsUrl}/ratings/${itemId}`, { headers: this.ratingHeaders() })
      .pipe(map(assertRatingResponse));
  }

  rateItem(itemId: number, rating: number): Observable<RatingSummary> {
    return lazyFetch<RatingSummary>(`${this.ratingsUrl}/ratings/${itemId}`, {
      method: 'PUT',
      headers: { ...this.ratingHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating }),
    }).pipe(map(assertRatingResponse));
  }

  get voterId(): string {
    let voterId = localStorage.getItem(VOTER_ID_KEY);
    if (!voterId) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      voterId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(VOTER_ID_KEY, voterId);
    }
    return voterId;
  }

  private ratingHeaders(): { [header: string]: string } {
    return { 'X-Voter-Id': this.voterId };
  }
}

function assertRatingResponse<T>(response: T): T {
  if (!response || typeof response !== 'object' || 'error' in response) {
    throw new Error('Ratings API request failed');
  }
  return response;
}

function lazyFetch<T>(url, options?) {
  return new Observable<T>(fetchObserver => {
    let cancelToken = false;
    fetch(url, options)
      .then(res => {
        if (!cancelToken) {
          return res.json()
            .then(data => {
              fetchObserver.next(data);
              fetchObserver.complete();
            });
        }
      }).catch(err => fetchObserver.error(err));
    return () => {
      cancelToken = true;
    };
  });
}

