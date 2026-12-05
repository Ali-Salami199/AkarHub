from django.urls import path
from .views import (
    PropertyListCreateView,
    PropertyDetailView,
    toggle_property_like,
    PropertyCommentListCreateView,
)

urlpatterns = [
    path('', PropertyListCreateView.as_view(), name='property-list-create'),
    path('<int:pk>/', PropertyDetailView.as_view(), name='property-detail'),
    path('<int:pk>/like/', toggle_property_like, name='property-toggle-like'),
    path('<int:pk>/comments/', PropertyCommentListCreateView.as_view(), name='property-comments'),
]
from .marketplace_views import ReportCreateView, SavedSearchView, NotificationListView, property_sitemap
urlpatterns += [
    path('<int:pk>/report/', ReportCreateView.as_view(), name='property-report'),
    path('saved-searches/', SavedSearchView.as_view(), name='saved-searches'),
    path('saved-searches/<int:pk>/', SavedSearchView.as_view(), name='saved-search-delete'),
    path('sitemap.xml', property_sitemap, name='property-sitemap'),
    path('notifications/', NotificationListView.as_view(), name='notifications'),
    path('notifications/<int:pk>/read/', NotificationListView.as_view(), name='notification-read'),
]
