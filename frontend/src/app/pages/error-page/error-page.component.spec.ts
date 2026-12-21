import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ErrorPageComponent } from './error-page.component';

@Component({ standalone: true, template: '' })
class HomeStubComponent {}

describe('ErrorPageComponent', () => {
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: HomeStubComponent },
          { path: '**', component: ErrorPageComponent },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create('/indirizzo-inesistente');
    page = harness.routeNativeElement!;
  });

  it('says that the address does not exist', () => {
    expect(page.textContent).toContain('non esiste');
  });

  it('leads back to the home page', async () => {
    page.querySelector<HTMLAnchorElement>('a.btn')!.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
