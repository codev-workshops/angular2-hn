import { Component, EventEmitter, Input, Output } from '@angular/core';

import { RatingSummary } from '../../models/rating';

export const MAX_STARS = 5;

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent {
  @Input() rating: RatingSummary;
  @Input() disabled = false;
  @Output() rate = new EventEmitter<number>();
  readonly stars: number[] = Array.from({ length: MAX_STARS }, (_, i) => i + 1);
  hovered = 0;

  get filledStars(): number {
    if (this.hovered) {
      return this.hovered;
    }
    return this.rating && this.rating.average ? Math.round(this.rating.average) : 0;
  }

  get summaryLabel(): string {
    if (!this.rating || !this.rating.count) {
      return 'Not rated yet';
    }
    const votes = this.rating.count === 1 ? 'rating' : 'ratings';
    return `Rated ${this.rating.average.toFixed(1)} out of ${MAX_STARS} from ${this.rating.count} ${votes}`;
  }

  select(star: number) {
    if (!this.disabled) {
      this.rate.emit(star);
    }
  }
}
