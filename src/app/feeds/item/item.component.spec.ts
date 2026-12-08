import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { ItemComponent } from './item.component';
import { CommentPipe } from '../../shared/pipes/comment.pipe';
import { SharedComponentsModule } from '../../shared/components/shared-components.module';
import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { SettingsService } from '../../shared/services/settings.service';
import { Story } from '../../shared/models/story';

describe('ItemComponent rating', () => {
  let fixture: ComponentFixture<ItemComponent>;
  let component: ItemComponent;
  let api: jasmine.SpyObj<HackerNewsAPIService>;

  const story = { id: 42, title: 'A story', url: 'https://example.com', type: 'link', user: 'pg', points: 10 } as unknown as Story;

  beforeEach(() => {
    api = jasmine.createSpyObj('HackerNewsAPIService', ['rateItem']);
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, SharedComponentsModule],
      declarations: [ItemComponent, CommentPipe],
      providers: [SettingsService, { provide: HackerNewsAPIService, useValue: api }],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(ItemComponent);
    component = fixture.componentInstance;
    component.item = story;
  });

  it('hides the rating until it is loaded', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-star-rating')).toBeNull();
  });

  it('hides the rating for jobs', () => {
    component.item = { ...story, type: 'job' } as Story;
    component.rating = { itemId: 42, average: null, count: 0, userRating: null };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-star-rating')).toBeNull();
  });

  it('shows the rating and saves a new one', () => {
    component.rating = { itemId: 42, average: null, count: 0, userRating: null };
    const saved = { itemId: 42, average: 4, count: 1, userRating: 4 };
    api.rateItem.and.returnValue(of(saved));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-star-rating').length).toBe(2);

    fixture.nativeElement.querySelectorAll('.subtext-laptop button.star')[3].click();

    expect(api.rateItem).toHaveBeenCalledWith(42, 4);
    expect(component.rating).toEqual(saved);
    expect(component.savingRating).toBe(false);
  });

  it('keeps the previous rating when saving fails', () => {
    const previous = { itemId: 42, average: 2, count: 1, userRating: null };
    component.rating = previous;
    api.rateItem.and.returnValue(throwError(new Error('offline')));

    component.rateItem(5);

    expect(component.rating).toBe(previous);
    expect(component.savingRating).toBe(false);
  });
});
