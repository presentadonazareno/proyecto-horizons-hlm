import { redirect } from 'react-router';
import type { Route } from './+types/product-redirect';
export function loader({params,request}:Route.LoaderArgs){return redirect(`/producto/${encodeURIComponent(params.handle)}${new URL(request.url).search}`,301);}
