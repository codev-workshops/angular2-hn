import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/Observable';
import fetch from 'unfetch';
import {map } from 'rxjs/operators';

import { Story } from '../models/story';
import { StoryRating, RatingsResponse } from '../models/story-rating';
import { User } from '../models/user';
import { PollResult } from '../models/poll-result';
import { environment } from '../../../environments/environment';

// wrap fetch in observable so we can keep it chill
@Injectable()
export class HackerNewsAPIService {
  baseUrl: string;
  ratingsApiUrl: string;

  constructor() {
    this.baseUrl = 'https://node-hnapi.herokuapp.com';
    this.ratingsApiUrl = environment.ratingsApiUrl;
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

  fetchRatings(storyIds: number[]): Observable<RatingsResponse> {
    const query = storyIds.length > 0 ? `?ids=${storyIds.join(',')}` : '';
    return lazyFetch<RatingsResponse>(`${this.ratingsApiUrl}${query}`);
  }

  fetchItemRating(storyId: number): Observable<StoryRating> {
    return lazyFetch<StoryRating>(`${this.ratingsApiUrl}/${storyId}`);
  }

  saveItemRating(storyId: number, rating: number): Observable<StoryRating> {
    return lazyFetch<StoryRating>(`${this.ratingsApiUrl}/${storyId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating })
    });
  }

  deleteItemRating(storyId: number): Observable<StoryRating> {
    return lazyFetch<StoryRating>(`${this.ratingsApiUrl}/${storyId}`, {
      method: 'DELETE'
    });
  }
}

function lazyFetch<T>(url, options?) {
  return new Observable<T>(fetchObserver => {
    let cancelToken = false;
    fetch(url, options)
      .then(res => {
        if (!cancelToken) {
          if (!res.ok) {
            fetchObserver.error(new Error(`HTTP ${res.status}`));
            return;
          }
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

