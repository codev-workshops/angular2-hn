import { Component, EventEmitter, Input, Output } from '@angular/core';

import { RatingSummary } from '../../models/rating';

export const MAX_STARS = 5;

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent {
  @Input() summary: RatingSummary;
  @Input() disabled = false;
  @Output() rate = new EventEmitter<number>();

  readonly stars = Array.from({ length: MAX_STARS }, (_, i) => i + 1);
  hovered: number | null = null;

  get displayed(): number {
    if (this.hovered !== null) {
      return this.hovered;
    }
    if (this.summary.userRating) {
      return this.summary.userRating;
    }
    return Math.round(this.summary.average);
  }

  get label(): string {
    if (!this.summary.count) {
      return 'Not rated yet';
    }
    const votes = this.summary.count === 1 ? 'rating' : 'ratings';
    return `${this.summary.average.toFixed(1)} average from ${this.summary.count} ${votes}`;
  }

  select(star: number) {
    if (!this.disabled && star !== this.summary.userRating) {
      this.rate.emit(star);
    }
  }
}
