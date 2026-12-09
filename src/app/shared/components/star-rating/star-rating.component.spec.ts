import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { StarRatingComponent } from './star-rating.component';

describe('StarRatingComponent', () => {
  let component: StarRatingComponent;
  let fixture: ComponentFixture<StarRatingComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [StarRatingComponent]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render 5 star buttons', () => {
    const buttons = fixture.debugElement.queryAll(By.css('.star-btn'));
    expect(buttons.length).toBe(5);
  });

  it('should fill stars up to the selected rating and emit ratingChange', () => {
    const emitted: number[] = [];
    component.ratingChange.subscribe((val: number) => emitted.push(val));

    const buttons = fixture.debugElement.queryAll(By.css('.star-btn'));
    buttons[3].nativeElement.click();
    fixture.detectChanges();

    expect(component.rating).toBe(4);
    expect(emitted).toEqual([4]);

    const filled = fixture.debugElement.queryAll(By.css('.star-btn.filled'));
    expect(filled.length).toBe(4);

    const label = fixture.debugElement.query(By.css('.rating-value'));
    expect(label.nativeElement.textContent.trim()).toBe('4/5');
  });

  it('should preview stars on hover and reset on mouse leave', () => {
    component.rating = 2;
    fixture.detectChanges();

    component.onStarEnter(5);
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('.star-btn.filled')).length).toBe(5);

    component.onStarsLeave();
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('.star-btn.filled')).length).toBe(2);
  });

  it('should not emit or change rating when readonly', () => {
    const emitted: number[] = [];
    component.readonly = true;
    component.rating = 3;
    component.ratingChange.subscribe((val: number) => emitted.push(val));
    fixture.detectChanges();

    component.selectStar(5);
    expect(component.rating).toBe(3);
    expect(emitted.length).toBe(0);
  });
});
