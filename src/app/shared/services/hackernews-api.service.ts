import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import fetch from 'unfetch';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import { Story } from '../models/story';
import { User } from '../models/user';
import { PollResult } from '../models/poll-result';
import {
  StarRatingSummary,
  StarRatingsBatchResponse,
  StarRatingsMap
} from '../models/star-rating';

// wrap fetch in observable so we can keep it chill
@Injectable()
export class HackerNewsAPIService {
  baseUrl: string;
  ratingsBaseUrl: string;

  constructor() {
    this.baseUrl = 'https://node-hnapi.herokuapp.com';
    this.ratingsBaseUrl = environment.ratingsApiUrl;
  }

  fetchFeed(feedType: string, page: number): Observable<Story[]> {
    return lazyFetch(`${this.baseUrl}/${feedType}?page=${page}`);
  }

  fetchItemContent(id: number): Observable<Story> {
    return lazyFetch(`${this.baseUrl}/item/${id}`).pipe(map((story: Story) => {
      if (story.type === 'poll') {
        const numberOfPollOptions = story.poll.length;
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

  fetchRatings(itemIds: number[], clientId?: string): Observable<StarRatingsMap> {
    const query = itemIds.length > 0 ? `?itemIds=${itemIds.join(',')}` : '';
    const headers: { [key: string]: string } = {};
    if (clientId) {
      headers['X-Client-Id'] = clientId;
    }
    return lazyFetch<StarRatingsBatchResponse>(
      `${this.ratingsBaseUrl}/ratings${query}`,
      { headers }
    ).pipe(map(response => response.ratings || {}));
  }

  fetchItemRating(itemId: number, clientId?: string): Observable<StarRatingSummary> {
    const headers: { [key: string]: string } = {};
    if (clientId) {
      headers['X-Client-Id'] = clientId;
    }
    return lazyFetch<StarRatingSummary>(
      `${this.ratingsBaseUrl}/ratings/${itemId}`,
      { headers }
    );
  }

  saveItemRating(itemId: number, rating: number, clientId?: string): Observable<StarRatingSummary> {
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json'
    };
    if (clientId) {
      headers['X-Client-Id'] = clientId;
    }
    return lazyFetch<StarRatingSummary>(
      `${this.ratingsBaseUrl}/ratings/${itemId}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({ rating })
      }
    );
  }
}

function lazyFetch<T>(url: string, options?: RequestInit) {
  return new Observable<T>(fetchObserver => {
    let cancelToken = false;
    fetch(url, options)
      .then(res => {
        if (!res.ok) {
          throw new Error(`Request failed with status ${res.status}`);
        }
        if (!cancelToken) {
          return res.json()
            .then(data => {
              fetchObserver.next(data);
              fetchObserver.complete();
            });
        }
      }).catch(err => {
        if (!cancelToken) {
          fetchObserver.error(err);
        }
      });
    return () => {
      cancelToken = true;
    };
  });
}

