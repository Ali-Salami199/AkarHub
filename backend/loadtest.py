from locust import HttpUser, task, between
class AkarHubVisitor(HttpUser):
    wait_time = between(1, 3)
    @task(5)
    def browse_properties(self):
        self.client.get('/api/properties/?page=1')
    @task(2)
    def search_city(self):
        self.client.get('/api/properties/?city=دمشق&page=1')
