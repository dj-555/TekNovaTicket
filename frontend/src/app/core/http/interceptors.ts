import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../auth/auth.store';

export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (/^https?:\/\//i.test(req.url) || req.url.startsWith('/brand/')) {
    return next(req);
  }

  const normalizedPath = req.url.startsWith('/') ? req.url : `/${req.url}`;
  return next(req.clone({ url: `${environment.apiBaseUrl}${normalizedPath}` }));
};

export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  const isAuthPublicEndpoint =
    req.url.endsWith('/auth/login') || req.url.endsWith('/auth/refresh');

  const token = auth.accessToken();
  const authedReq =
    token && !isAuthPublicEndpoint
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(authedReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthPublicEndpoint
      ) {
        return from(auth.refreshSession()).pipe(
          switchMap((newToken) => {
            if (!newToken) {
              auth.clearSession();
              void router.navigate(['/login']);
              return throwError(() => error);
            }
            const retried = req.clone({
              setHeaders: { Authorization: `Bearer ${newToken}` }
            });
            return next(retried);
          })
        );
      }
      return throwError(() => error);
    })
  );
};

const etagCache = new Map<string, { etag: string; body: unknown }>();

export const conditionalETagInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') {
    return next(req);
  }

  const cached = etagCache.get(req.urlWithParams);
  const requestToSend = cached
    ? req.clone({ setHeaders: { 'If-None-Match': cached.etag } })
    : req;

  return next(requestToSend).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const etag = event.headers.get('ETag');
        if (etag && event.status === 200) {
          etagCache.set(req.urlWithParams, { etag, body: event.body });
        }
      }
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 304 && cached) {
        return of(
          new HttpResponse({
            status: 200,
            body: cached.body,
            headers: error.headers,
            url: req.urlWithParams
          })
        );
      }
      return throwError(() => error);
    }),
    map((ev) => ev)
  );
};
