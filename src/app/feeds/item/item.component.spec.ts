import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { By } from '@angular/platform-browser';
import { BehaviorSubject, of } from 'rxjs';

import { ItemComponent } from './item.component';
import { SharedComponentsModule } from '../../shared/components/shared-components.module';
import { PipesModule } from '../../shared/pipes/pipes.module';
import { SettingsService } from '../../shared/services/settings.service';
import { RatingsService } from '../../shared/services/ratings.service';
import { Story } from '../../shared/models/story';

describe('ItemComponent', () => {
  let component: ItemComponent;
  let fixture: ComponentFixture<ItemComponent>;
  let ratingsSubject: BehaviorSubject<{ [storyId: number]: number }>;
  let ratingsServiceMock: {
    ratings$: any;
    getRating: jasmine.Spy;
    setRating: jasmine.Spy;
  };

  const sampleStory: Story = {
    id: 5001,
    title: 'Sample Hacker News Story',
    points: 120,
    user: 'pg',
    time: 1700000000,
    time_ago: 1,
    type: 'story',
    url: 'https://example.com/story',
    domain: 'example.com',
    comments: [],
    comments_count: 12,
    poll: [],
    poll_votes_count: 0,
    deleted: false,
    dead: false
  };

  beforeEach(async(() => {
    ratingsSubject = new BehaviorSubject<{ [storyId: number]: number }>({ 5001: 3 });
    ratingsServiceMock = {
      ratings$: ratingsSubject.asObservable(),
      getRating: jasmine.createSpy('getRating').and.callFake((id: number) => ratingsSubject.value[id] || 0),
      setRating: jasmine.createSpy('setRating').and.callFake((id: number, rating: number) => {
        ratingsSubject.next({ ...ratingsSubject.value, [id]: rating });
        return of({ storyId: id, rating, updatedAt: '2026-12-09T00:00:00Z' });
      })
    };

    TestBed.configureTestingModule({
      imports: [RouterTestingModule, SharedComponentsModule, PipesModule],
      declarations: [ItemComponent],
      providers: [
        {
          provide: SettingsService,
          useValue: {
            settings: {
              showSettings: false,
              openLinkInNewTab: false,
              theme: 'default',
              titleFontSize: '16',
              listSpacing: '0'
            }
          }
        },
        { provide: RatingsService, useValue: ratingsServiceMock }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ItemComponent);
    component = fixture.componentInstance;
    component.item = sampleStory;
    fixture.detectChanges();
  });

  it('should display the current star rating for the news item', () => {
    expect(component.currentRating).toBe(3);
    const starComponents = fixture.debugElement.queryAll(By.css('app-star-rating'));
    expect(starComponents.length).toBeGreaterThan(0);
  });

  it('should save the new star rating when a star is clicked', () => {
    const laptopStarButtons = fixture.debugElement.queryAll(By.css('.subtext-laptop .star-btn'));
    expect(laptopStarButtons.length).toBe(5);

    laptopStarButtons[4].nativeElement.click();
    fixture.detectChanges();

    expect(ratingsServiceMock.setRating).toHaveBeenCalledWith(5001, 5);
    expect(component.currentRating).toBe(5);
  });
});
