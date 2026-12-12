import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [
        provideRouter([
          { path: 'users', component: Sidebar },
          { path: 'users/add', component: Sidebar },
          { path: 'product-management', component: Sidebar },
        ]),
      ],
    }).compileComponents();
  });

  it('should render User List, Add User, and Product Management navigation links', () => {
    const fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const links = Array.from(compiled.querySelectorAll('nav a')).map((a) => ({
      text: a.textContent?.trim(),
      href: a.getAttribute('href'),
    }));

    expect(links).toEqual([
      { text: 'User List', href: '/users' },
      { text: 'Add User', href: '/users/add' },
      { text: 'Product Management', href: '/product-management' },
    ]);
  });

  it('should collapse when isOpen input is false', () => {
    const fixture = TestBed.createComponent(Sidebar);
    fixture.componentRef.setInput('isOpen', false);
    fixture.detectChanges();
    const aside = (fixture.nativeElement as HTMLElement).querySelector('aside.sidebar');

    expect(aside?.classList.contains('sidebar--collapsed')).toBe(true);
    expect(aside?.getAttribute('aria-hidden')).toBe('true');
  });
});

