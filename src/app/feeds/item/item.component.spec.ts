import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { ItemComponent } from './item.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { CommentPipe } from '../../shared/pipes/comment.pipe';
import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { SettingsService } from '../../shared/services/settings.service';
import { Story } from '../../shared/models/story';

describe('ItemComponent star rating', () => {
  let fixture: ComponentFixture<ItemComponent>;
  let component: ItemComponent;
  let api: jasmine.SpyObj<HackerNewsAPIService>;

  const story = { id: 101, title: 'A story', url: 'https://example.com', type: 'story', points: 5, user: 'pg' } as Story;

  beforeEach(() => {
    api = jasmine.createSpyObj('HackerNewsAPIService', ['rateItem']);
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      declarations: [ItemComponent, StarRatingComponent, CommentPipe],
      providers: [SettingsService, { provide: HackerNewsAPIService, useValue: api }]
    });
    fixture = TestBed.createComponent(ItemComponent);
    component = fixture.componentInstance;
    component.item = story;
    component.rating = { itemId: 101, average: 4, count: 3, userRating: null };
    fixture.detectChanges();
  });

  it('renders the rating summary for the item', () => {
    const summary = fixture.nativeElement.querySelector('.subtext-laptop .rating-summary');
    expect(summary.textContent.trim()).toBe('4.0 (3)');
  });

  it('saves a rating and shows the updated summary', () => {
    api.rateItem.and.returnValue(of({ itemId: 101, average: 4.25, count: 4, userRating: 5 }));
    component.onRate(5);
    fixture.detectChanges();
    expect(api.rateItem).toHaveBeenCalledWith(101, 5);
    expect(component.rating.userRating).toBe(5);
    expect(component.savingRating).toBe(false);
    const summary = fixture.nativeElement.querySelector('.subtext-laptop .rating-summary');
    expect(summary.textContent.trim()).toBe('4.3 (4)');
  });

  it('shows an error and keeps the previous rating when saving fails', () => {
    api.rateItem.and.returnValue(throwError(new Error('offline')));
    component.onRate(2);
    fixture.detectChanges();
    expect(component.rating.count).toBe(3);
    expect(component.ratingError).toBe(true);
    expect(fixture.nativeElement.querySelector('.rating-error')).not.toBeNull();
  });

  it('hides the rating for job posts', () => {
    component.item = { ...story, type: 'job' } as Story;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-star-rating')).toBeNull();
  });
});
