import { TestBed } from '@angular/core/testing';
import { Footer } from './footer';

describe('Footer', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
    }).compileComponents();
  });

  it('should render only copyright reserved by ProductMangement', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent?.trim()).toContain('Copyright reserved by ProductMangement.');
    expect(compiled.querySelector('nav')).toBeNull();
    expect(compiled.querySelectorAll('a').length).toBe(0);
  });
});

