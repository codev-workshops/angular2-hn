import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let fixture: ComponentFixture<StarRatingComponent>;
  let component: StarRatingComponent;
  let element: HTMLElement;

  const stars = () => Array.from(element.querySelectorAll<HTMLButtonElement>('button.star'));
  const filledCount = () => stars().filter(star => star.classList.contains('filled')).length;
  const summary = () => element.querySelector('.summary').textContent.trim().replace(/\s+/g, ' ');

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [StarRatingComponent] });
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
  });

  it('renders five accessible star buttons', () => {
    component.rating = { itemId: 1, average: null, count: 0, userRating: null };
    fixture.detectChanges();

    expect(stars().length).toBe(5);
    expect(stars().map(star => star.getAttribute('aria-label'))).toEqual([
      'Rate 1 out of 5', 'Rate 2 out of 5', 'Rate 3 out of 5', 'Rate 4 out of 5', 'Rate 5 out of 5'
    ]);
    expect(filledCount()).toBe(0);
    expect(summary()).toBe('not rated');
    expect(element.querySelector('.star-rating').getAttribute('aria-label')).toBe('Not rated yet');
  });

  it('fills stars to the rounded average and shows the summary', () => {
    component.rating = { itemId: 1, average: 3.6, count: 12, userRating: 4 };
    fixture.detectChanges();

    expect(filledCount()).toBe(4);
    expect(summary()).toBe('3.6 (12) · yours 4');
    expect(stars()[3].classList).toContain('mine');
    expect(stars()[3].getAttribute('aria-pressed')).toBe('true');
    expect(element.querySelector('.star-rating').getAttribute('aria-label'))
      .toBe('Rated 3.6 out of 5 from 12 ratings');
  });

  it('previews the hovered star and resets on mouse leave', () => {
    component.rating = { itemId: 1, average: 1, count: 1, userRating: null };
    fixture.detectChanges();

    stars()[4].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(filledCount()).toBe(5);

    element.querySelector('.star-rating').dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(filledCount()).toBe(1);
  });

  it('emits the selected star', () => {
    component.rating = { itemId: 1, average: null, count: 0, userRating: null };
    fixture.detectChanges();
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));

    stars()[2].click();

    expect(emitted).toEqual([3]);
  });

  it('does not emit while disabled', () => {
    component.rating = { itemId: 1, average: null, count: 0, userRating: null };
    component.disabled = true;
    fixture.detectChanges();
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));

    component.select(2);

    expect(stars().every(star => star.disabled)).toBe(true);
    expect(emitted).toEqual([]);
  });
});
