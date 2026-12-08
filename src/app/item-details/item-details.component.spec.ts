import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ItemDetailsComponent } from './item-details.component';
import { HackerNewsAPIService } from '../shared/services/hackernews-api.service';
import { SettingsService } from '../shared/services/settings.service';
import { Story } from '../shared/models/story';
import { CommentPipe } from '../shared/pipes/comment.pipe';

describe('ItemDetailsComponent rating', () => {
  let fixture: ComponentFixture<ItemDetailsComponent>;
  let component: ItemDetailsComponent;
  let api: jasmine.SpyObj<HackerNewsAPIService>;

  const story = { id: 42, title: 'A story', url: 'https://example.com', type: 'link', comments: [] } as unknown as Story;

  beforeEach(() => {
    spyOn(window, 'scrollTo');
    api = jasmine.createSpyObj('HackerNewsAPIService', ['fetchItemContent', 'fetchRating', 'rateItem']);
    api.fetchItemContent.and.returnValue(of(story));
    TestBed.configureTestingModule({
      declarations: [ItemDetailsComponent, CommentPipe],
      providers: [
        SettingsService,
        { provide: HackerNewsAPIService, useValue: api },
        { provide: ActivatedRoute, useValue: { params: of({ id: '42' }) } },
        { provide: Location, useValue: { back: () => {} } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(ItemDetailsComponent);
    component = fixture.componentInstance;
  });

  it('loads the rating of the item', () => {
    const rating = { itemId: 42, average: 3, count: 2, userRating: null };
    api.fetchRating.and.returnValue(of(rating));

    fixture.detectChanges();

    expect(api.fetchRating).toHaveBeenCalledWith(42);
    expect(component.rating).toEqual(rating);
  });

  it('saves a rating and shows the updated summary', () => {
    api.fetchRating.and.returnValue(of({ itemId: 42, average: null, count: 0, userRating: null }));
    const saved = { itemId: 42, average: 2, count: 1, userRating: 2 };
    api.rateItem.and.returnValue(of(saved));
    fixture.detectChanges();

    component.rateItem(2);

    expect(api.rateItem).toHaveBeenCalledWith(42, 2);
    expect(component.rating).toEqual(saved);
    expect(component.savingRating).toBe(false);
  });

  it('hides the rating when it cannot be loaded', () => {
    api.fetchRating.and.returnValue(throwError(new Error('down')));

    fixture.detectChanges();

    expect(component.rating).toBeUndefined();
    expect(component.item).toEqual(story);
  });
});
