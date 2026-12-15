import { TestBed } from '@angular/core/testing';

import { SettingsComponent } from './settings.component';
import { SettingsService } from '../../shared/services/settings.service';

describe('SettingsComponent', () => {
  let savedTheme: string;

  beforeEach(async () => {
    savedTheme = localStorage.getItem('theme');
    localStorage.setItem('theme', 'default');
    await TestBed.configureTestingModule({
      declarations: [SettingsComponent]
    }).compileComponents();
  });

  afterEach(() => {
    if (savedTheme === null) {
      localStorage.removeItem('theme');
    } else {
      localStorage.setItem('theme', savedTheme);
    }
  });

  it('selects and persists the Yellow theme', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();
    const yellow: HTMLInputElement = fixture.nativeElement.querySelector('input[value="yellow"]');

    expect(yellow.checked).toBe(false);
    yellow.click();
    fixture.detectChanges();

    expect(yellow.checked).toBe(true);
    expect(TestBed.inject(SettingsService).settings.theme).toBe('yellow');
    expect(localStorage.getItem('theme')).toBe('yellow');
  });
});
