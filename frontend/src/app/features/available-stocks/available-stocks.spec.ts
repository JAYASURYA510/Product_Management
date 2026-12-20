import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AvailableStocks } from './available-stocks';

describe('AvailableStocks', () => {
  let component: AvailableStocks;
  let fixture: ComponentFixture<AvailableStocks>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvailableStocks],
    }).compileComponents();

    fixture = TestBed.createComponent(AvailableStocks);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
