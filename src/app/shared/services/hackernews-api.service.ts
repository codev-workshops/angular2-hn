import { Injectable } from '@angular/core';
import { Observable } from 'rxjs/Observable';
import fetch from 'unfetch';
import {map } from 'rxjs/operators';

import { Story } from '../models/story';
import { User } from '../models/user';
import { PollResult } from '../models/poll-result';
import { RatingSummary } from '../models/rating';
import { SettingsService } from './settings.service';
import { environment } from '../../../environments/environment';

// wrap fetch in observable so we can keep it chill
@Injectable()
export class HackerNewsAPIService {
  baseUrl: string;
  ratingsUrl: string;

  constructor(private settingsService: SettingsService) {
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

  fetchRatings(ids: number[]): Observable<{ [itemId: string]: RatingSummary }> {
    return lazyFetch(`${this.ratingsUrl}/ratings?ids=${ids.join(',')}`, {
      headers: { 'X-Client-Id': this.settingsService.ratingClientId }
    }).pipe(map((body: { ratings?: { [itemId: string]: RatingSummary }, error?: string }) => {
      if (!body.ratings) {
        throw new Error(body.error);
      }
      return body.ratings;
    }));
  }

  rateItem(id: number, rating: number): Observable<RatingSummary> {
    return lazyFetch(`${this.ratingsUrl}/ratings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': this.settingsService.ratingClientId },
      body: JSON.stringify({ rating })
    }).pipe(map((body: RatingSummary & { error?: string }) => {
      if (body.error) {
        throw new Error(body.error);
      }
      return body;
    }));
  }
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

