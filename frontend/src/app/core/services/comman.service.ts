import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { Injectable, inject } from "@angular/core";
import { Environment } from "./environment";

@Injectable({
  providedIn: 'root'
})
export class CommanService {
  private readonly env = inject(Environment);

  constructor(private http: HttpClient) {}

  list(url: string): Observable<any[]> {
    return this.http.get<any[]>(this.env.buildApiUrl(url));
  }

  getById<T = any>(url: string): Observable<T> {
    return this.http.get<T>(this.env.buildApiUrl(url));
  }

  create(url: string, data: any): Observable<any> {
    return this.http.post<any>(this.env.buildApiUrl(url), data);
  }

  update(url: string, data: any): Observable<any> {
    return this.http.put<any>(this.env.buildApiUrl(url), data);
  }

  delete(url: string): Observable<any> {
    return this.http.delete<any>(this.env.buildApiUrl(url));
  }

  listsubcategory(url: string): Observable<any[]> {
    return this.http.get<any[]>(this.env.buildApiUrl(url));
  }
}