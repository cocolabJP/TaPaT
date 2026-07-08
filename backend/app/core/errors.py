class ProjectImagesDirectoryNotFoundError(Exception):
    def __init__(self, images_dir: str) -> None:
        self.images_dir = images_dir
        super().__init__(f"images directory not found: {images_dir}")


class LabelsDirectoryNotFoundError(Exception):
    def __init__(self, labels_dir: str) -> None:
        self.labels_dir = labels_dir
        super().__init__(f"labels directory not found: {labels_dir}")


class ProjectNotFoundError(Exception):
    def __init__(self, project_id: int) -> None:
        self.project_id = project_id
        super().__init__(f"project not found: {project_id}")


class StoragePathNotFoundError(Exception):
    def __init__(self, storage_path_id: int) -> None:
        self.storage_path_id = storage_path_id
        super().__init__(f"storage path not found: {storage_path_id}")


class ImageNotFoundError(Exception):
    def __init__(self, image_id: int) -> None:
        self.image_id = image_id
        super().__init__(f"image not found: {image_id}")


class AnnotationJobNotFoundError(Exception):
    def __init__(self, job_id: int) -> None:
        self.job_id = job_id
        super().__init__(f"annotation job not found: {job_id}")


class BoxNotFoundError(Exception):
    def __init__(self, box_id: int) -> None:
        self.box_id = box_id
        super().__init__(f"box not found: {box_id}")
