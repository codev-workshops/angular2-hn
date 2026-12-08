import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription } from 'rxjs/Subscription';

import { HackerNewsAPIService } from '../shared/services/hackernews-api.service';
import { SettingsService } from '../shared/services/settings.service';

import { Story } from '../shared/models/story';
import { RatingSummary } from '../shared/models/rating';
import { Settings } from '../shared/models/settings';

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
  savingRating = false;
  errorMessage = '';
  settings: Settings;

  constructor(
    private _hackerNewsAPIService: HackerNewsAPIService,
    private _settingsService: SettingsService,
    private route: ActivatedRoute,
    private _location: Location
  ) {
    this.settings = this._settingsService.settings;
  }

  ngOnInit() {
    this.sub = this.route.params.subscribe(params => {
      let itemID = +params['id'];
      this._hackerNewsAPIService.fetchItemContent(itemID).subscribe(item => {
        this.item = item;
      }, error => this.errorMessage = 'Could not load item comments.');
      this.loadRating(itemID);
    });
    window.scrollTo(0, 0);
  }

  ngOnDestroy() {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
  }

  loadRating(itemID: number) {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    this.rating = null;
    this.ratingSub = this._hackerNewsAPIService.fetchRating(itemID).subscribe(
      rating => this.rating = rating,
      () => this.rating = null
    );
  }

  onRate(rating: number) {
    if (this.ratingSub) {
      this.ratingSub.unsubscribe();
    }
    this.savingRating = true;
    this.ratingSub = this._hackerNewsAPIService.rateItem(this.item.id, rating).subscribe(
      summary => {
        this.rating = summary;
        this.savingRating = false;
      },
      () => this.savingRating = false
    );
  }

  goBack() {
    this._location.back();
  }

  get hasUrl(): boolean {
    return this.item.url.indexOf('http') === 0;
  }

}
