import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription } from 'rxjs';

import { HackerNewsAPIService } from '../shared/services/hackernews-api.service';
import { RatingsService } from '../shared/services/ratings.service';
import { SettingsService } from '../shared/services/settings.service';

import { Story } from '../shared/models/story';
import { Settings } from '../shared/models/settings';

@Component({
  selector: 'app-item-details',
  templateUrl: './item-details.component.html',
  styleUrls: ['./item-details.component.scss']
})
export class ItemDetailsComponent implements OnInit, OnDestroy {
  sub: Subscription;
  ratingsSub: Subscription;
  item: Story;
  currentRating = 0;
  errorMessage = '';
  settings: Settings;

  constructor(
    private _hackerNewsAPIService: HackerNewsAPIService,
    private _settingsService: SettingsService,
    private ratingsService: RatingsService,
    private route: ActivatedRoute,
    private _location: Location
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {
    this.ratingsSub = this.ratingsService.ratings$.subscribe(ratings => {
      if (this.item) {
        this.currentRating = ratings[this.item.id] || 0;
      }
    });

    this.sub = this.route.params.subscribe(params => {
      let itemID = +params['id'];
      this.currentRating = this.ratingsService.getRating(itemID);
      this.ratingsService.loadRating(itemID);
      this._hackerNewsAPIService.fetchItemContent(itemID).subscribe(item => {
        this.item = item;
        this.currentRating = this.ratingsService.getRating(item.id);
      }, error => this.errorMessage = 'Could not load item comments.');
    });
    window.scrollTo(0, 0);
  }

  ngOnDestroy() {
    if (this.sub) {
      this.sub.unsubscribe();
    }
    if (this.ratingsSub) {
      this.ratingsSub.unsubscribe();
    }
  }

  onRatingChange(rating: number): void {
    if (!this.item) {
      return;
    }
    this.currentRating = rating;
    this.ratingsService.setRating(this.item.id, rating).subscribe();
  }

  goBack() {
    this._location.back();
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

}
