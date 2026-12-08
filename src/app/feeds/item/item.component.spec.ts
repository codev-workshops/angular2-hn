import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { ItemComponent } from './item.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { PipesModule } from '../../shared/pipes/pipes.module';
import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { SettingsService } from '../../shared/services/settings.service';
import { Story } from '../../shared/models/story';
import { RatingSummary } from '../../shared/models/rating';

describe('ItemComponent star rating', () => {
  let fixture: ComponentFixture<ItemComponent>;
  let component: ItemComponent;
  let api: jasmine.SpyObj<HackerNewsAPIService>;
  const story = { id: 7, title: 'A story', url: 'https://example.com', type: 'link', points: 10, user: 'pg' } as any as Story;
  const rating: RatingSummary = { itemId: 7, average: 0, count: 0, userRating: null };

  beforeEach(() => {
    api = jasmine.createSpyObj('HackerNewsAPIService', ['rateItem']);
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, PipesModule],
      declarations: [ItemComponent, StarRatingComponent],
      providers: [
        { provide: HackerNewsAPIService, useValue: api },
        { provide: SettingsService, useValue: { settings: { titleFontSize: '16', listSpacing: '0' } } },
      ],
    });
    fixture = TestBed.createComponent(ItemComponent);
    component = fixture.componentInstance;
    component.item = story;
  });

  it('hides the star rating when no rating summary is available', () => {
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('app-star-rating'))).toBeNull();
  });

  it('renders the star rating when a summary is provided', () => {
    component.rating = rating;
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('app-star-rating')).length).toBe(2);
  });

  it('saves a rating and shows the updated summary', () => {
    const updated: RatingSummary = { itemId: 7, average: 4, count: 1, userRating: 4 };
    api.rateItem.and.returnValue(of(updated));
    component.rating = rating;
    component.onRate(4);
    expect(api.rateItem).toHaveBeenCalledWith(7, 4);
    expect(component.rating).toEqual(updated);
    expect(component.savingRating).toBe(false);
  });

  it('keeps the previous summary when saving fails', () => {
    api.rateItem.and.returnValue(throwError(new Error('down')));
    component.rating = rating;
    component.onRate(4);
    expect(component.rating).toBe(rating);
    expect(component.savingRating).toBe(false);
  });
});
