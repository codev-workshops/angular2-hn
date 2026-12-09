import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';

import { StarRatingSummary } from '../../models/star-rating';
import { StarRatingService } from '../../services/star-rating.service';

@Component({
  selector: 'app-star-rating',
  templateUrl: './star-rating.component.html',
  styleUrls: ['./star-rating.component.scss']
})
export class StarRatingComponent implements OnInit, OnChanges, OnDestroy {
  @Input() itemId: number;
  @Input() itemTitle = '';

  readonly stars: number[] = [1, 2, 3, 4, 5];
  hoveredStar = 0;
  isSaving = false;
  summary: StarRatingSummary = {
    itemId: 0,
    average: 0,
    count: 0,
    userRating: null
  };

  private ratingSub: Subscription;
  private saveSub: Subscription;

  constructor(private starRatingService: StarRatingService) {}

  ngOnInit(): void {
    this.subscribeToRating();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.itemId && !changes.itemId.firstChange) {
      this.subscribeToRating();
    }
  }

  ngOnDestroy(): void {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    if (this.saveSub) {
      this.saveSub.unsubscribe();
    }
  }

  get activeStars(): number {
    if (this.hoveredStar > 0) {
      return this.hoveredStar;
    }
    if (this.summary.userRating !== null) {
      return this.summary.userRating;
    }
    return Math.round(this.summary.average);
  }

  get summaryTooltip(): string {
    if (this.summary.count === 0) {
      return 'Rate 1 to 5 stars';
    }
    const label = this.summary.count === 1 ? 'rating' : 'ratings';
    const base = `Average ${this.summary.average}/5 (${this.summary.count} ${label})`;
    return this.summary.userRating !== null
      ? `${base} · Your rating: ${this.summary.userRating}/5`
      : base;
  }

  isFilled(star: number): boolean {
    return star <= this.activeStars;
  }

  onStarHover(star: number): void {
    this.hoveredStar = star;
  }

  onStarLeave(): void {
    this.hoveredStar = 0;
  }

  selectRating(star: number): void {
    if (!this.itemId || this.isSaving) {
      return;
    }
    this.isSaving = true;
    if (this.saveSub) {
      this.saveSub.unsubscribe();
    }
    this.saveSub = this.starRatingService.rateItem(this.itemId, star).subscribe(
      updated => {
        this.summary = updated;
        this.isSaving = false;
      },
      () => {
        this.isSaving = false;
      }
    );
  }

  getStarAriaLabel(star: number): string {
    const unit = star === 1 ? 'star' : 'stars';
    return this.itemTitle
      ? `Rate ${this.itemTitle} ${star} out of 5 ${unit}`
      : `Rate ${star} out of 5 ${unit}`;
  }

  private subscribeToRating(): void {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    if (!this.itemId) {
      return;
    }
    this.ratingSub = this.starRatingService.getRating$(this.itemId).subscribe(summary => {
      this.summary = summary;
    });
  }
}
