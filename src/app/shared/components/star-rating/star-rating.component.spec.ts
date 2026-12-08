import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let fixture: ComponentFixture<StarRatingComponent>;
  let component: StarRatingComponent;
  let element: HTMLElement;

  const stars = () => Array.from(element.querySelectorAll<HTMLButtonElement>('button.star'));
  const filledCount = () => stars().filter(star => star.classList.contains('filled')).length;
  const summary = () => element.querySelector('.rating-summary').textContent.trim();

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [StarRatingComponent] });
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('renders five accessible star buttons', () => {
    expect(stars().length).toBe(5);
    expect(stars()[4].getAttribute('aria-label')).toBe('Rate 5 out of 5');
  });

  it('shows "Not rated" when there are no ratings', () => {
    expect(filledCount()).toBe(0);
    expect(summary()).toBe('Not rated');
  });

  it('fills stars to the rounded average and shows average and count', () => {
    component.average = 3.6;
    component.count = 7;
    fixture.detectChanges();
    expect(filledCount()).toBe(4);
    expect(summary()).toBe('3.6 (7)');
  });

  it('prefers the user\'s own rating over the average', () => {
    component.average = 4.5;
    component.count = 2;
    component.userRating = 2;
    fixture.detectChanges();
    expect(filledCount()).toBe(2);
    expect(stars()[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('previews the hovered star', () => {
    stars()[2].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(filledCount()).toBe(3);
  });

  it('emits the clicked star value', () => {
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));
    stars()[3].click();
    expect(emitted).toEqual([4]);
  });

  it('does not emit while disabled', () => {
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));
    component.disabled = true;
    fixture.detectChanges();
    component.onRate(1);
    expect(emitted).toEqual([]);
    expect(stars()[0].disabled).toBe(true);
  });
});
