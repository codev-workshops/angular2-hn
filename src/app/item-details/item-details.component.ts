import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription } from 'rxjs/Subscription';

import { HackerNewsAPIService } from '../shared/services/hackernews-api.service';
import { SettingsService } from '../shared/services/settings.service';
import { RatingService } from '../shared/services/rating.service';

import { Story } from '../shared/models/story';
import { Settings } from '../shared/models/settings';
import { RatingSummary } from '../shared/models/rating';

@Component({
  selector: 'app-item-details',
  templateUrl: './item-details.component.html',
  styleUrls: ['./item-details.component.scss']
})
export class ItemDetailsComponent implements OnInit, OnDestroy {
  sub: Subscription;
  ratingSub: Subscription;
  item: Story;
  rating: RatingSummary;
  errorMessage = '';
  settings: Settings;

  constructor(
    private _hackerNewsAPIService: HackerNewsAPIService,
    private _settingsService: SettingsService,
    private ratingService: RatingService,
    private route: ActivatedRoute,
    private _location: Location
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {
    this.sub = this.route.params.subscribe(params => {
      let itemID = +params['id'];
      this.loadRating(itemID);
      this._hackerNewsAPIService.fetchItemContent(itemID).subscribe(item => {
        this.item = item;
      }, error => this.errorMessage = 'Could not load item comments.');
    });
    window.scrollTo(0, 0);
  }

  ngOnDestroy() {
    [this.sub, this.ratingSub].forEach(sub => sub && sub.unsubscribe());
  }

  goBack() {
    this._location.back();
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

  private loadRating(itemID: number) {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    this.rating = undefined;
    this.ratingSub = this.ratingService.fetchRating(itemID).subscribe(
      rating => this.rating = rating,
      () => this.rating = undefined
    );
  }
}
