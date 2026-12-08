import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { StarRatingComponent } from './star-rating.component';
import { RatingService } from '../../services/rating.service';

describe('StarRatingComponent', () => {
  let fixture: ComponentFixture<StarRatingComponent>;
  let component: StarRatingComponent;
  let ratingService: jasmine.SpyObj<RatingService>;
  let element: HTMLElement;

  const stars = () => Array.from(element.querySelectorAll<HTMLButtonElement>('button.star'));
  const filledCount = () => stars().filter(star => star.classList.contains('filled')).length;

  beforeEach(() => {
    ratingService = jasmine.createSpyObj('RatingService', ['rateItem']);
    TestBed.configureTestingModule({
      declarations: [StarRatingComponent],
      providers: [{ provide: RatingService, useValue: ratingService }],
    });
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    component.itemId = 7;
  });

  it('renders five accessible star buttons', () => {
    fixture.detectChanges();
    expect(stars().length).toBe(5);
    expect(stars()[2].getAttribute('aria-label')).toBe('Rate 3 out of 5');
    expect(stars()[2].type).toBe('button');
  });

  it('shows a placeholder when the item has no ratings', () => {
    fixture.detectChanges();
    expect(element.textContent).toContain('Not rated yet');
    expect(filledCount()).toBe(0);
  });

  it('shows the rounded average and rating count', () => {
    component.rating = { itemId: 7, average: 3.6, count: 5, userRating: null };
    fixture.detectChanges();
    expect(element.textContent).toContain('3.6 (5 ratings)');
    expect(filledCount()).toBe(4);
  });

  it('uses the singular label for a single rating', () => {
    component.rating = { itemId: 7, average: 2, count: 1, userRating: null };
    fixture.detectChanges();
    expect(element.textContent).toContain('2.0 (1 rating)');
  });

  it('highlights the current user rating', () => {
    component.rating = { itemId: 7, average: 4.5, count: 2, userRating: 3 };
    fixture.detectChanges();
    expect(filledCount()).toBe(3);
    expect(stars()[2].getAttribute('aria-pressed')).toBe('true');
    expect(element.textContent).toContain('you rated 3');
  });

  it('previews the hovered star', () => {
    fixture.detectChanges();
    stars()[3].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(filledCount()).toBe(4);
  });

  it('saves a rating when a star is clicked', () => {
    const summary = { itemId: 7, average: 5, count: 1, userRating: 5 };
    ratingService.rateItem.and.returnValue(of(summary));
    fixture.detectChanges();

    stars()[4].click();
    fixture.detectChanges();

    expect(ratingService.rateItem).toHaveBeenCalledWith(7, 5);
    expect(component.rating).toEqual(summary);
    expect(element.textContent).toContain('5.0 (1 rating)');
    expect(component.saving).toBe(false);
  });

  it('shows an error when saving fails', () => {
    ratingService.rateItem.and.returnValue(throwError(new Error('offline')));
    fixture.detectChanges();

    stars()[0].click();
    fixture.detectChanges();

    expect(element.querySelector('.rating-error').textContent).toContain('Could not save rating.');
    expect(component.saving).toBe(false);
  });
});
