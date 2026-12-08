import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';

import { FeedComponent } from './feed.component';
import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { Story } from '../../shared/models/story';

describe('FeedComponent ratings', () => {
  let fixture: ComponentFixture<FeedComponent>;
  let component: FeedComponent;
  let api: jasmine.SpyObj<HackerNewsAPIService>;

  const stories = [
    { id: 1, type: 'story', url: 'https://a.example' },
    { id: 2, type: 'job', url: 'https://b.example' },
    { id: 3, type: 'story', url: 'https://c.example' }
  ] as Story[];
  const ratings = { 1: { itemId: 1, average: 5, count: 1, userRating: 5 } };

  beforeEach(() => {
    api = jasmine.createSpyObj('HackerNewsAPIService', ['fetchFeed', 'fetchRatings']);
    api.fetchFeed.and.returnValue(of(stories));
    spyOn(window, 'scrollTo');
    TestBed.configureTestingModule({
      declarations: [FeedComponent],
      providers: [
        { provide: HackerNewsAPIService, useValue: api },
        { provide: ActivatedRoute, useValue: { data: of({ feedType: 'news' }), params: of({ page: '1' }) } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(FeedComponent);
    component = fixture.componentInstance;
  });

  it('fetches ratings for the loaded non-job stories in one request', () => {
    api.fetchRatings.and.returnValue(of(ratings));
    fixture.detectChanges();
    expect(api.fetchRatings).toHaveBeenCalledTimes(1);
    expect(api.fetchRatings).toHaveBeenCalledWith([1, 3]);
    expect(component.ratings).toEqual(ratings);
  });

  it('still shows the feed when the ratings API fails', () => {
    api.fetchRatings.and.returnValue(throwError(new Error('down')));
    fixture.detectChanges();
    expect(component.items).toEqual(stories);
    expect(component.ratings).toEqual({});
    expect(component.errorMessage).toBe('');
  });
});
