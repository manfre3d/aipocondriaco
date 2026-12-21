import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { IntroComponent } from './intro.component';

@Component({ standalone: true, template: '' })
class ConsultationStubComponent {}

describe('IntroComponent', () => {
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: IntroComponent },
          { path: 'consulto', component: ConsultationStubComponent },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create('/');
    page = harness.routeNativeElement!;
  });

  it('opens the consultation from the button', async () => {
    const button = page.querySelector<HTMLAnchorElement>('a.btn')!;
    expect(button.textContent).toContain('Inizia il consulto');
    button.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/consulto');
  });

  it('warns that it is theatre and points to a real doctor', () => {
    expect(page.textContent).toContain('Non contiene medicina, contiene teatro.');
    expect(page.textContent).toContain('rivolgetevi al vostro medico');
  });

  it('does not claim that every reply is scripted', () => {
    expect(page.textContent).toContain('improvvisate o scritte in anticipo');
  });

  it('shows the gauge at rest on Florido', () => {
    expect(page.querySelector('app-gauge svg')?.getAttribute('aria-label')).toContain('100 su 100, Florido');
  });
});
