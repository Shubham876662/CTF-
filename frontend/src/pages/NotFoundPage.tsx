import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
    <div className="card-surface max-w-md w-full p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EEFC] text-[#6554C0]">
        <Compass className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-3xl font-bold text-[#25334A]">404</h1>
      <p className="mt-2 text-base font-semibold text-[#25334A]">Page not found</p>
      <p className="mt-1 text-sm text-[#5D6B82]">
        The route you requested does not exist or has been moved.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="btn-primary">
          <Home className="h-4 w-4" />
          Back to Home
        </Link>
        <Link to="/events" className="btn-secondary">
          Explore Events
        </Link>
      </div>
    </div>
  </div>
);
