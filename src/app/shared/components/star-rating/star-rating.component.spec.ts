import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';

import { StarRatingSummary } from '../../models/star-rating';
import { StarRatingService } from '../../services/star-rating.service';
import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let component: StarRatingComponent;
  let fixture: ComponentFixture<StarRatingComponent>;
  let ratingSubject: BehaviorSubject<StarRatingSummary>;
  let ratingServiceSpy: jasmine.SpyObj<StarRatingService>;

  beforeEach(async(() => {
    ratingSubject = new BehaviorSubject<StarRatingSummary>({
      itemId: 123,
      average: 0,
      count: 0,
      userRating: null
    });

    ratingServiceSpy = jasmine.createSpyObj('StarRatingService', ['getRating$', 'rateItem']);
    ratingServiceSpy.getRating$.and.returnValue(ratingSubject.asObservable());
    ratingServiceSpy.rateItem.and.callFake((itemId: number, rating: number) => {
      const updated: StarRatingSummary = {
        itemId,
        average: rating,
        count: 1,
        userRating: rating
      };
      ratingSubject.next(updated);
      return of(updated);
    });

    TestBed.configureTestingModule({
      declarations: [StarRatingComponent],
      providers: [
        { provide: StarRatingService, useValue: ratingServiceSpy }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    component.itemId = 123;
    component.itemTitle = 'Show HN: Angular Star Rating';
    fixture.detectChanges();
  });

  it('renders 5 accessible star buttons', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button.star-button')
    );
    expect(buttons.length).toBe(5);
    expect(buttons[0].getAttribute('aria-label')).toContain('1 out of 5 star');
    expect(buttons[4].getAttribute('aria-label')).toContain('5 out of 5 stars');
  });

  it('submits the selected rating and fills stars 1 through N', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button.star-button')
    );
    buttons[3].click();
    fixture.detectChanges();

    expect(ratingServiceSpy.rateItem).toHaveBeenCalledWith(123, 4);
    const filled = fixture.nativeElement.querySelectorAll('button.star-button.filled');
    expect(filled.length).toBe(4);
    expect(buttons[3].getAttribute('aria-pressed')).toBe('true');

    const summaryEl: HTMLElement = fixture.nativeElement.querySelector('.star-summary');
    expect(summaryEl.textContent.trim()).toBe('4.0 (1)');
  });

  it('previews hovered stars and restores current rating on leave', () => {
    component.onStarHover(5);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('button.star-button.filled').length).toBe(5);

    component.onStarLeave();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('button.star-button.filled').length).toBe(0);
  });

  it('displays formatted average and count from service', () => {
    ratingSubject.next({
      itemId: 123,
      average: 4.5,
      count: 2,
      userRating: 5
    });
    fixture.detectChanges();

    const summaryEl: HTMLElement = fixture.nativeElement.querySelector('.star-summary');
    expect(summaryEl.textContent.trim()).toBe('4.5 (2)');
    expect(fixture.nativeElement.querySelectorAll('button.star-button.filled').length).toBe(5);
  });
});
