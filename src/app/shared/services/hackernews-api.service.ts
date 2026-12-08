import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/Observable';
import fetch from 'unfetch';
import {map } from 'rxjs/operators';

import { Story } from '../models/story';
import { User } from '../models/user';
import { PollResult } from '../models/poll-result';
import { RatingSummaries, RatingSummary } from '../models/rating';
import { environment } from '../../../environments/environment';

const VOTER_ID_KEY = 'ratingVoterId';

// wrap fetch in observable so we can keep it chill
@Injectable()
export class HackerNewsAPIService {
  baseUrl: string;
  ratingsUrl: string;

  constructor() {
    this.baseUrl = 'https://node-hnapi.herokuapp.com';
    this.ratingsUrl = `${environment.ratingsApiUrl}/ratings`;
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

  fetchRatings(ids: number[]): Observable<RatingSummaries> {
    return lazyFetch<{ ratings: RatingSummaries }>(`${this.ratingsUrl}?ids=${ids.join(',')}`, {
      headers: { 'X-Voter-Id': this.voterId }
    }).pipe(map(body => throwOnApiError(body).ratings));
  }

  fetchRating(id: number): Observable<RatingSummary> {
    return lazyFetch<RatingSummary>(`${this.ratingsUrl}/${id}`, {
      headers: { 'X-Voter-Id': this.voterId }
    }).pipe(map(throwOnApiError));
  }

  rateItem(id: number, rating: number): Observable<RatingSummary> {
    return lazyFetch<RatingSummary>(`${this.ratingsUrl}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Voter-Id': this.voterId },
      body: JSON.stringify({ rating })
    }).pipe(map(throwOnApiError));
  }

  private get voterId(): string {
    let voterId = localStorage.getItem(VOTER_ID_KEY);
    if (!voterId) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      voterId = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(VOTER_ID_KEY, voterId);
    }
    return voterId;
  }
}

function throwOnApiError<T>(body: T): T {
  const error = body && (body as { error?: string }).error;
  if (error) {
    throw new Error(error);
  }
  return body;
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

