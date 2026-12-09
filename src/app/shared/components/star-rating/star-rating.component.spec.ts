import { SimpleChange } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { StarRatingComponent } from './star-rating.component';
import { StarRatingService } from '../../services/star-rating.service';

describe('StarRatingComponent', () => {
  let component: StarRatingComponent;
  let fixture: ComponentFixture<StarRatingComponent>;
  let service: StarRatingService;

  beforeEach(async(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      declarations: [StarRatingComponent],
      providers: [StarRatingService]
    }).compileComponents();
  }));

  beforeEach(() => {
    service = TestBed.inject(StarRatingService);
    service.fetchFn = (url: string, options?: RequestInit) => {
      const body = options && options.body ? JSON.parse(options.body as string) : { rating: 1 };
      const idMatch = url.match(/\/ratings\/(\d+)/);
      const itemId = idMatch ? Number(idMatch[1]) : 0;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ itemId, rating: body.rating })
      });
    };

    fixture = TestBed.createComponent(StarRatingComponent);
    component = fixture.componentInstance;
    component.itemId = 101;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders 5 accessible star buttons for a 1-5 scale', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button.star-btn')
    );
    expect(buttons.length).toBe(5);
    expect(buttons[0].getAttribute('aria-label')).toBe('Rate 1 out of 5 stars');
    expect(buttons[4].getAttribute('aria-label')).toBe('Rate 5 out of 5 stars');
  });

  it('selects a rating when a star is clicked and displays the rank', () => {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button.star-btn')
    );
    buttons[3].click();
    fixture.detectChanges();

    expect(component.rating).toBe(4);
    expect(buttons[0].classList.contains('filled')).toBe(true);
    expect(buttons[3].classList.contains('filled')).toBe(true);
    expect(buttons[4].classList.contains('filled')).toBe(false);
    expect(buttons[3].getAttribute('aria-pressed')).toBe('true');

    const label: HTMLElement = fixture.nativeElement.querySelector('.rating-value');
    expect(label.textContent.trim()).toBe('4/5');
  });

  it('previews stars on hover and restores saved rating on mouseleave', () => {
    component.onHoverStar(3);
    fixture.detectChanges();
    expect(component.isFilled(3)).toBe(true);
    expect(component.isFilled(4)).toBe(false);

    component.onLeaveStars();
    fixture.detectChanges();
    expect(component.isFilled(1)).toBe(false);
  });

  it('updates displayed rating when itemId input changes', () => {
    service.setRating(202, 5).subscribe();
    component.itemId = 202;
    component.ngOnChanges({
      itemId: new SimpleChange(101, 202, false)
    });
    fixture.detectChanges();

    expect(component.rating).toBe(5);
  });
});
