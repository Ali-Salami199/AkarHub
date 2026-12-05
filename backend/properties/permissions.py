from rest_framework import permissions


class IsOwnerOrReadOnly(permissions.BasePermission):
    """
    يسمح بالقراءة للجميع، ويقصر التعديل والحذف على المالك الفعلي فقط.
    """

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True

        if not request.user or not request.user.is_authenticated:
            return False

        # يدعم Property (owner) و PropertyComment (author)
        owner = getattr(obj, 'owner', None) or getattr(obj, 'author', None)
        return owner == request.user