import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IntroComponent } from './intro.component';

describe('IntroComponent', () => {
  it('renders a heading', () => {
    TestBed.configureTestingModule({ imports: [IntroComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(IntroComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')).not.toBeNull();
  });
});
