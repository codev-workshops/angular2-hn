import { Component, Input, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';

import { RatingSummary } from '../../models/rating';
import { RatingService } from '../../services/rating.service';

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent implements OnDestroy {
  @Input() itemId: number;
  @Input() rating: RatingSummary;
  readonly stars: number[] = Array.from({ length: RatingService.maxRating }, (_, i) => i + 1);
  hovered = 0;
  saving = false;
  errorMessage = '';
  private saveSub: Subscription;

  constructor(private ratingService: RatingService) {}

  get userRating(): number {
    return (this.rating && this.rating.userRating) || 0;
  }

  get displayedRating(): number {
    if (this.hovered) {
      return this.hovered;
    }
    if (this.userRating) {
      return this.userRating;
    }
    return this.rating && this.rating.average ? Math.round(this.rating.average) : 0;
  }

  get summaryText(): string {
    if (!this.rating || !this.rating.count) {
      return 'Not rated yet';
    }
    const label = this.rating.count === 1 ? 'rating' : 'ratings';
    return `${this.rating.average.toFixed(1)} (${this.rating.count} ${label})`;
  }

  rate(star: number) {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.unsubscribeSave();
    this.saveSub = this.ratingService.rateItem(this.itemId, star).subscribe(
      summary => {
        this.rating = summary;
        this.saving = false;
      },
      () => {
        this.errorMessage = 'Could not save rating.';
        this.saving = false;
      }
    );
  }

  ngOnDestroy() {
    this.unsubscribeSave();
  }

  private unsubscribeSave() {
    if (this.saveSub) {
      this.saveSub.unsubscribe();
    }
  }
}
