import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { ActivatedRoute } from '@angular/router';

import { HackerNewsAPIService } from '../../shared/services/hackernews-api.service';
import { RatingService } from '../../shared/services/rating.service';
import { Story } from '../../shared/models/story';
import { RatingSummaryMap } from '../../shared/models/rating';

@Component({
  selector: 'app-feed',
  templateUrl: './feed.component.html',
  styleUrls: ['./feed.component.scss']
})

export class FeedComponent implements OnInit, OnDestroy {
  typeSub: Subscription;
  pageSub: Subscription;
  ratingsSub: Subscription;
  items: Story[];
  ratings: RatingSummaryMap = {};
  feedType: string;
  pageNum: number;
  listStart: number;
  errorMessage = '';

  constructor(
    private _hackerNewsAPIService: HackerNewsAPIService,
    private ratingService: RatingService,
    private route: ActivatedRoute
  ) { }

  ngOnInit() {
    this.typeSub = this.route
      .data
      .subscribe(data => {
        this.feedType = (data as any).feedType;
      });

    this.pageSub = this.route.params.subscribe(params => {
      this.pageNum = params['page'] ? +params['page'] : 1;
      this._hackerNewsAPIService.fetchFeed(this.feedType, this.pageNum)
        .subscribe(
          items => {
            this.items = items;
            this.loadRatings(items);
          },
          error => this.errorMessage = 'Could not load ' + this.feedType + ' stories.',
          () => {
            this.listStart = ((this.pageNum - 1) * 30) + 1;
            window.scrollTo(0, 0);
          }
        );
    });
  }

  ngOnDestroy() {
    [this.typeSub, this.pageSub, this.ratingsSub].forEach(sub => sub && sub.unsubscribe());
  }

  private loadRatings(items: Story[]) {
    if (this.ratingsSub) {
      this.ratingsSub.unsubscribe();
    }
    this.ratings = {};
    const ids = items.filter(item => item.type !== 'job').map(item => item.id);
    this.ratingsSub = this.ratingService.fetchRatings(ids).subscribe(
      ratings => this.ratings = ratings,
      () => this.ratings = {}
    );
  }
}
