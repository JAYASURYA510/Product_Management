import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { NgSelectComponent } from '@ng-select/ng-select';
import { StockTransactionBase } from './stock-transaction-base';

@Component({
  selector: 'app-stock-outward',
  imports: [CurrencyPipe, ReactiveFormsModule, NgSelectComponent],
  templateUrl: './stock-outward.html',
  styleUrl: './inventory.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockOutward extends StockTransactionBase {
  protected override readonly transactionType = 'EXPORT' as const;
}
