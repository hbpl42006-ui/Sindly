from django.contrib import admin

from .models import RecentSearch, SearchLog


@admin.register(RecentSearch)
class RecentSearchAdmin(admin.ModelAdmin):
    list_display = ("query", "user", "guest", "updated_at")
    search_fields = ("query",)


@admin.register(SearchLog)
class SearchLogAdmin(admin.ModelAdmin):
    list_display = ("query", "normalized_query", "searched_at")
    search_fields = ("query", "normalized_query")
