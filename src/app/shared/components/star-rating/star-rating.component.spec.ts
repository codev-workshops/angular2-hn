import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let fixture: ComponentFixture<StarRatingComponent>;
  let component: StarRatingComponent;

  function stars(): HTMLButtonElement[] {
    return fixture.debugElement.queryAll(By.css('button.star')).map(el => el.nativeElement);
  }

  function filledCount(): number {
    return stars().filter(star => star.classList.contains('filled')).length;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [StarRatingComponent] });
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    component.summary = { itemId: 1, average: 0, count: 0, userRating: null };
    fixture.detectChanges();
  });

  it('renders five accessible star buttons', () => {
    expect(stars().length).toBe(5);
    expect(stars()[2].getAttribute('aria-label')).toBe('Rate 3 out of 5 stars');
    expect(stars()[2].type).toBe('button');
  });

  it('shows no filled stars and no summary when unrated', () => {
    expect(filledCount()).toBe(0);
    expect(fixture.debugElement.query(By.css('.rating-summary'))).toBeNull();
    expect(component.label).toBe('Not rated yet');
  });

  it('fills stars from the rounded average and shows average and count', () => {
    component.summary = { itemId: 1, average: 3.6, count: 7, userRating: null };
    fixture.detectChanges();
    expect(filledCount()).toBe(4);
    expect(fixture.debugElement.query(By.css('.rating-summary')).nativeElement.textContent.trim()).toBe('3.6 (7)');
  });

  it('prefers the current user rating over the average', () => {
    component.summary = { itemId: 1, average: 4.4, count: 5, userRating: 2 };
    fixture.detectChanges();
    expect(filledCount()).toBe(2);
    expect(stars()[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('previews the hovered star', () => {
    stars()[3].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(filledCount()).toBe(4);
  });

  it('emits the selected star', () => {
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));
    stars()[4].click();
    expect(emitted).toEqual([5]);
  });

  it('does not emit when disabled or re-selecting the current rating', () => {
    const emitted: number[] = [];
    component.rate.subscribe((value: number) => emitted.push(value));
    component.summary = { itemId: 1, average: 3, count: 1, userRating: 3 };
    fixture.detectChanges();
    stars()[2].click();
    component.disabled = true;
    fixture.detectChanges();
    component.select(5);
    expect(emitted).toEqual([]);
  });
});
