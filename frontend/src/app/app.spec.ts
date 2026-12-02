import { provideHttpClient } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { PriorityBadgeComponent } from './shared/ui/priority-badge/priority-badge.component';

describe('TekNovaTicket Frontend Smoke Suite', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, PriorityBadgeComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient()
      ]
    }).compileComponents();
  });

  it('should create root App shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render URGENT priority badge with accessible text', () => {
    const fixture = TestBed.createComponent(PriorityBadgeComponent);
    fixture.componentRef.setInput('priority', 'URGENT');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('URGENT');
  });
});
